"""Pure-Python Vietnamese-aware BM25 + RRF + MMR retriever for HBDT docs.

Adapted from the retrieval core logic (weighted unigram/bigram tokenization,
accent folding, sentence-boundary chunking with overlap, normalized BM25 with
IDF coverage and TF-IDF cosine, RRF fusion, and MMR diversification).
Zero DOM, zero network, zero third-party dependencies.
"""

from dataclasses import dataclass
from functools import lru_cache
import math
from pathlib import Path
import re
import unicodedata

# Tunables adapted for concise markdown system docs and legal references.
CHUNK_SIZE = 700
CHUNK_OVERLAP = 140
MIN_CHUNK_SIZE = 40

BM25_K1 = 1.5
BM25_B = 0.75

# Bigrams carry strong phrase signal in Vietnamese retail/accounting terms.
W_UNIGRAM = 1.0
W_BIGRAM = 1.4
W_FOLDED_UNI = 0.35
W_FOLDED_BI = 0.5

RETRIEVE_K = 18
FUSE_K = 10
FINAL_K = 5
RRF_K = 60
MMR_LAMBDA = 0.72
MIN_SCORE = 0.05

CONF_COVERAGE_W = 0.6
CONF_COSINE_W = 0.4
THRESHOLD_HIGH = 0.45
THRESHOLD_LOW = 0.25
THRESHOLD_RELATED = 0.12

INSUFFICIENT_CONTEXT = "INSUFFICIENT_CONTEXT"

_STOP_WORDS = frozenset(
    (
        "và của là các có trong cho với được một những này đó khi thì không để từ "
        "hoặc nếu như đã sẽ bị bởi nên vì ra vào lên xuống tại về theo trên dưới "
        "sau trước cũng còn mà nhưng hay tuy dù nữa rất quá lắm chỉ đều tất cả "
        "nào gì ai đâu sao bao nhiêu mấy rồi đang vẫn hãy đừng chưa thế gồm nay "
        "the a an and or of to in on at for with is are was were be been by from "
        "that this these those it its as not but if then than which what when"
    ).split()
)

# Small domain synonym map so short queries still match official doc terms.
_SYNONYMS: dict[str, str] = {
    "tt88": "thong tu 88",
    "thong tu 88": "thong tu 88 2021 tt btc",
    "s1": "s1-hkd doanh thu",
    "s2": "s2-hkd kho",
    "s4": "s4-hkd nghia vu thue",
    "vietqr": "sepay webhook thanh toan",
    "pos": "ban hang nhanh fast-sales",
    "phan quyen": "rbac vai tro phan quyen",
}

_HEADING_RE = re.compile(r"^(#{1,4})\s+(.+?)\s*$")
_WORD_RE = re.compile(r"[^\w\s]+", re.UNICODE)
_SENT_RE = re.compile(r"[^\n]*?(?:[.!?;]+(?=\s|$)|\n|$)")
_FALSE_SPLIT_RE = re.compile(r"^(?:\d+|[IVXLC]+|[A-ZÀ-Ỹ][a-zà-ỹ]{0,3}|v)\.$")


@dataclass(frozen=True)
class Chunk:
    id: str
    doc: str
    section: str
    text: str


@dataclass(frozen=True)
class RetrievedChunk:
    chunk: Chunk
    score: float
    cosine: float
    coverage: float
    conf: float
    rrf: float = 0.0


@dataclass(frozen=True)
class _IndexedDoc:
    chunk_id: str
    tf: dict[str, float]
    length: float
    norm: float


def fold_vietnamese(text: str) -> str:
    """Strip Vietnamese diacritics and map đ -> d for accent-insensitive fallback."""
    decomposed = unicodedata.normalize("NFD", text)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return stripped.replace("đ", "d").replace("Đ", "D")


_STOP_WORDS_FOLDED = frozenset(fold_vietnamese(w) for w in _STOP_WORDS)


def _split_words(text: str) -> list[str]:
    if not text:
        return []
    normalized = unicodedata.normalize("NFC", text.lower()).replace("_", " ")
    cleaned = _WORD_RE.sub(" ", normalized)
    return [tok for tok in cleaned.split() if tok]


def tokenize(text: str) -> list[tuple[str, float, str]]:
    """Return weighted typed tokens: (token, weight, kind)."""
    words = _split_words(text)
    out: list[tuple[str, float, str]] = []
    for i, word in enumerate(words):
        folded = fold_vietnamese(word)
        if word not in _STOP_WORDS and folded not in _STOP_WORDS_FOLDED:
            out.append((word, W_UNIGRAM, "u"))
            if folded != word:
                out.append((f"~{folded}", W_FOLDED_UNI, "fu"))
        if i > 0:
            bigram = f"{words[i - 1]}_{word}"
            out.append((bigram, W_BIGRAM, "b"))
            folded_bi = fold_vietnamese(bigram)
            if folded_bi != bigram:
                out.append((f"~{folded_bi}", W_FOLDED_BI, "fb"))
    return out


def _sentence_spans(text: str, chunk_size: int = CHUNK_SIZE) -> list[tuple[int, int]]:
    raw: list[tuple[int, int]] = []
    pos = 0
    length = len(text)
    while pos < length:
        match = _SENT_RE.match(text, pos)
        if not match or match.end() == pos:
            pos += 1
            continue
        raw.append((match.start(), match.end()))
        pos = match.end()

    out: list[tuple[int, int]] = []
    for start, end in raw:
        if not text[start:end].strip():
            continue
        if out:
            prev_s, prev_e = out[-1]
            prev_txt = text[prev_s:prev_e].rstrip()
            tail = prev_txt.split()[-1] if prev_txt.split() else ""
            if (_FALSE_SPLIT_RE.match(tail) or len(prev_txt.strip()) < 4) and (end - prev_s) <= chunk_size:
                out[-1] = (prev_s, end)
                continue
        cur_s = start
        while (end - cur_s) > chunk_size:
            window = text[cur_s : cur_s + chunk_size]
            cut = window.rfind(" ")
            if cut < int(chunk_size * 0.5):
                cut = chunk_size
            out.append((cur_s, cur_s + cut))
            cur_s += cut
        if end > cur_s:
            out.append((cur_s, end))
    return out


def chunk_markdown(
    content: str,
    doc_name: str,
    *,
    chunk_size: int = CHUNK_SIZE,
    overlap: int = CHUNK_OVERLAP,
    min_chunk_size: int = MIN_CHUNK_SIZE,
) -> list[Chunk]:
    """Split a markdown document by headings first, then by sentence windows."""
    sections: list[tuple[str, list[str]]] = []
    current_section = "Tong quan"
    current_lines: list[str] = []

    for line in content.splitlines():
        heading = _HEADING_RE.match(line)
        if heading:
            body = "\n".join(current_lines).strip()
            if body:
                sections.append((current_section, current_lines))
            current_section = heading.group(2).strip()
            current_lines = []
        else:
            current_lines.append(line)

    if "\n".join(current_lines).strip():
        sections.append((current_section, current_lines))

    chunks: list[Chunk] = []
    counter = 0
    for section_title, lines in sections:
        section_text = "\n".join(lines).strip()
        if not section_text:
            continue
        spans = _sentence_spans(section_text, chunk_size)
        if not spans:
            continue
        i0 = 0
        while i0 < len(spans):
            i1 = i0
            end = spans[i0][1]
            while i1 + 1 < len(spans) and (spans[i1 + 1][1] - spans[i0][0]) <= chunk_size:
                i1 += 1
                end = spans[i1][1]
            start = spans[i0][0]
            piece = section_text[start:end].strip()
            if len(piece) >= min_chunk_size or not chunks:
                counter += 1
                chunks.append(Chunk(id=f"{doc_name}#{counter}", doc=doc_name, section=section_title, text=piece))
            if i1 + 1 >= len(spans):
                break
            nxt = i1 + 1
            j = i1
            while j > i0 and (end - spans[j][0]) <= overlap:
                j -= 1
            if i0 < j <= i1:
                nxt = j
            i0 = max(nxt, i0 + 1)
    return chunks


def _expand_queries(question: str) -> list[str]:
    """Generate the raw query plus an optional domain-synonym expansion."""
    queries = [question.strip()]
    folded = fold_vietnamese(question.lower())
    expansions: list[str] = []
    for key, extra in _SYNONYMS.items():
        pattern = r"\b" + re.escape(key) + r"\b"
        if re.search(pattern, folded):
            expansions.append(extra)
    if expansions:
        queries.append(question.strip() + " " + " ".join(expansions))
    return queries


def _jaccard(a: str, b: str) -> float:
    set_a = set(_split_words(a))
    set_b = set(_split_words(b))
    if not set_a or not set_b:
        return 0.0
    inter = len(set_a & set_b)
    return inter / (len(set_a) + len(set_b) - inter)


def rrf_fuse(runs: list[list[RetrievedChunk]], *, k: int = RRF_K) -> list[RetrievedChunk]:
    """Reciprocal Rank Fusion across multiple candidate lists."""
    merged: dict[str, RetrievedChunk] = {}
    for run in runs:
        for rank, item in enumerate(run):
            add_rrf = 1.0 / (k + rank + 1)
            existing = merged.get(item.chunk.id)
            if existing is None:
                merged[item.chunk.id] = RetrievedChunk(
                    chunk=item.chunk,
                    score=item.score,
                    cosine=item.cosine,
                    coverage=item.coverage,
                    conf=item.conf,
                    rrf=add_rrf,
                )
            else:
                merged[item.chunk.id] = RetrievedChunk(
                    chunk=existing.chunk,
                    score=max(existing.score, item.score),
                    cosine=max(existing.cosine, item.cosine),
                    coverage=max(existing.coverage, item.coverage),
                    conf=max(existing.conf, item.conf),
                    rrf=existing.rrf + add_rrf,
                )
    out = list(merged.values())
    out.sort(key=lambda item: item.rrf, reverse=True)
    return out


def mmr(candidates: list[RetrievedChunk], k: int = FINAL_K, lam: float = MMR_LAMBDA) -> list[RetrievedChunk]:
    """Maximal Marginal Relevance to suppress near-duplicate overlapping chunks."""
    pool = list(candidates)
    if len(pool) <= 1:
        return pool[:k]
    max_rel = max((c.rrf or c.score) for c in pool) or 1.0
    selected: list[RetrievedChunk] = []
    while len(selected) < k and pool:
        best_idx = 0
        best_val = -math.inf
        for idx, cand in enumerate(pool):
            rel = (cand.rrf or cand.score) / max_rel
            max_sim = max((_jaccard(cand.chunk.text, s.chunk.text) for s in selected), default=0.0)
            val = lam * rel - (1.0 - lam) * max_sim
            if val > best_val:
                best_val = val
                best_idx = idx
        selected.append(pool.pop(best_idx))
    return selected


class RagRetriever:
    """In-memory BM25 + coverage + cosine retriever with RRF and MMR."""

    def __init__(self, chunks: list[Chunk]):
        self.chunks = chunks
        self._chunk_map = {c.id: c for c in chunks}
        self._n = len(chunks)
        df: dict[str, int] = {}
        raw_docs: list[tuple[str, dict[str, float], float]] = []
        total_len = 0.0

        for chunk in chunks:
            tf: dict[str, float] = {}
            for tok, weight, _ in tokenize(f"{chunk.section} {chunk.text}"):
                tf[tok] = tf.get(tok, 0.0) + weight
            doc_len = sum(tf.values())
            total_len += doc_len
            raw_docs.append((chunk.id, tf, doc_len))
            for tok in tf:
                df[tok] = df.get(tok, 0) + 1

        self._idf = {
            tok: math.log(1.0 + (self._n - freq + 0.5) / (freq + 0.5))
            for tok, freq in df.items()
        }
        self._max_idf = math.log(1.0 + (self._n + 0.5) / 0.5)
        self._avgdl = (total_len / self._n) if self._n else 1.0

        docs: list[_IndexedDoc] = []
        for chunk_id, tf, doc_len in raw_docs:
            norm_sq = 0.0
            for tok, freq in tf.items():
                wt = math.log1p(freq) * self._idf.get(tok, 0.0)
                norm_sq += wt * wt
            docs.append(_IndexedDoc(chunk_id=chunk_id, tf=tf, length=doc_len, norm=math.sqrt(norm_sq) or 1e-9))
        self._docs = docs

    @classmethod
    def from_markdown_files(cls, paths: list[Path]) -> "RagRetriever":
        all_chunks: list[Chunk] = []
        for path in paths:
            if not path.is_file():
                continue
            text = path.read_text(encoding="utf-8")
            all_chunks.extend(chunk_markdown(text, path.name))
        return cls(all_chunks)

    def search(self, query: str, *, top_k: int = RETRIEVE_K, min_score: float = MIN_SCORE) -> list[RetrievedChunk]:
        if not self._n or not query.strip():
            return []
        q_toks = tokenize(query)
        if not q_toks:
            return []

        q_tf: dict[str, float] = {}
        cov_terms: dict[str, float] = {}
        for tok, weight, kind in q_toks:
            q_tf[tok] = q_tf.get(tok, 0.0) + weight
            if kind == "u" and tok not in cov_terms:
                cov_terms[tok] = self._idf.get(tok, self._max_idf)
        if not cov_terms:
            return []
        cov_denom = sum(cov_terms.values())
        if cov_denom <= 0:
            return []

        q_vec: dict[str, float] = {}
        q_norm_sq = 0.0
        bm_max = 0.0
        for tok, freq in q_tf.items():
            idf = self._idf.get(tok)
            if idf is None:
                continue
            wt = math.log1p(freq) * idf
            q_vec[tok] = wt
            q_norm_sq += wt * wt
            bm_max += freq * idf * (BM25_K1 + 1.0)
        if bm_max <= 0:
            return []
        q_norm = math.sqrt(q_norm_sq) or 1e-9

        results: list[RetrievedChunk] = []
        for doc in self._docs:
            denom_len = BM25_K1 * (1.0 - BM25_B + BM25_B * (doc.length / self._avgdl))
            dot = 0.0
            bm = 0.0
            for tok, qw in q_vec.items():
                freq = doc.tf.get(tok)
                if not freq:
                    continue
                idf = self._idf.get(tok, 0.0)
                dot += qw * math.log1p(freq) * idf
                bm += q_tf[tok] * idf * (freq * (BM25_K1 + 1.0)) / (freq + denom_len)
            if bm <= 0:
                continue

            cov_num = sum(idf_val for tok, idf_val in cov_terms.items() if tok in doc.tf)
            cosine = min(1.0, dot / (q_norm * doc.norm))
            coverage = min(1.0, cov_num / cov_denom)
            score = min(1.0, bm / bm_max)
            if score < min_score:
                continue

            conf = CONF_COVERAGE_W * coverage + CONF_COSINE_W * cosine
            results.append(
                RetrievedChunk(
                    chunk=self._chunk_map[doc.chunk_id],
                    score=score,
                    cosine=cosine,
                    coverage=coverage,
                    conf=conf,
                )
            )

        results.sort(key=lambda item: item.score, reverse=True)
        return results[:top_k]

    def retrieve(self, question: str, *, final_k: int = FINAL_K) -> tuple[list[RetrievedChunk], float]:
        """Run query expansion, BM25 retrieval, RRF fusion, and MMR diversification."""
        queries = _expand_queries(question)
        runs = [self.search(q, top_k=RETRIEVE_K) for q in queries]
        if not any(runs):
            return [], 0.0
        best_conf = max((run[0].conf for run in runs if run), default=0.0)
        fused = rrf_fuse(runs)[:FUSE_K]
        diversified = mmr(fused, k=final_k)
        return diversified, best_conf


def is_sufficient_confidence(conf: float) -> bool:
    """Grounded Q&A fails closed below THRESHOLD_LOW instead of guessing."""
    return conf >= THRESHOLD_LOW


def is_related_confidence(conf: float) -> bool:
    """Weak matches in [THRESHOLD_RELATED, THRESHOLD_LOW) can be surfaced as suggestions."""
    return conf >= THRESHOLD_RELATED


def default_corpus_paths() -> list[Path]:
    repo_root = Path(__file__).resolve().parents[4]
    return [repo_root / "docs" / "ai-design" / "system-knowledge-base.md"]


@lru_cache
def get_default_retriever() -> RagRetriever:
    return RagRetriever.from_markdown_files(default_corpus_paths())
