"""chatbot/ 폴더의 상담 원칙과 참고자료를 챗봇 페이지용 knowledge.json 으로 묶습니다.

    python3 chatbot/build_knowledge.py

- instructions.md            : 상담 원칙 (매 질문마다 보냄)
- knowledge/files.txt 의 01~02 : 어린이집 정보·오리엔테이션 (매 질문마다 보냄)
- 나머지 자료                 : 사례 단위로 나눠, 질문과 가장 관련 있는 몇 개만 골라 보냄
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ALWAYS = {"01_center_info.md", "02_orientation.md"}
LABELS = {
    "03_counsel_guide.md": "충주어린이집 상담 가이드",
    "04_counsel_script.md": "충주어린이집 상담 대본",
    "05_gyeonggi_casebook.md": "경기도육아종합지원센터 상담 사례집",
}

def strip_header(text):
    lines = text.split("\n")
    return "\n".join(l for l in lines if not l.startswith("# ") and not l.startswith("> ")).strip()

def split_numbered(text):
    """'1. 제목' 처럼 번호가 1, 2, 3... 순서대로 커지는 줄에서 나눕니다."""
    lines, chunks, cur, title, expect = text.split("\n"), [], [], "", 1
    for i, line in enumerate(lines):
        m = re.match(r"^(\d+)\.\s*(.*)$", line.strip())
        if m and int(m.group(1)) == expect:
            if cur: chunks.append((title, "\n".join(cur).strip()))
            t = m.group(2).strip() or (lines[i + 1].strip() if i + 1 < len(lines) else "")
            title, cur, expect = t, [line], expect + 1
        else:
            cur.append(line)
    if cur: chunks.append((title, "\n".join(cur).strip()))
    return [c for c in chunks if len(c[1]) > 80]

def split_guide(text):
    """각 사례의 '상담사례' 표시 바로 앞(최대 8줄 위)에 있는 'N. 제목' 줄에서 나눕니다."""
    lines = text.split("\n")
    starts = []
    for i, line in enumerate(lines):
        if line.strip() != "상담사례": continue
        for j in range(i - 1, max(-1, i - 9), -1):
            if re.match(r"^\d+\.\s*\S", lines[j].strip()) and len(lines[j].strip()) < 25:
                starts.append(j); break
    out = []
    for k, s in enumerate(starts):
        e = starts[k + 1] if k + 1 < len(starts) else len(lines)
        out.append((re.sub(r"^\d+\.\s*", "", lines[s].strip()), "\n".join(lines[s:e]).strip()))
    return out

def split_casebook(text):
    parts = re.split(r"(?<=내용입니다\.)\n", text)
    out = []
    for p in parts:
        p = p.strip()
        if len(p) < 80: continue
        m = re.search(r"^\d+\.\s*(.+)$", p, re.M)
        out.append((m.group(1).strip() if m else p[:20], p))
    return out

files = [l.strip() for l in (ROOT / "knowledge/files.txt").read_text(encoding="utf-8").split("\n")
         if l.strip() and not l.startswith("#")]
always, chunks = [], []
for f in files:
    text = (ROOT / "knowledge" / f).read_text(encoding="utf-8")
    if f in ALWAYS:
        always.append(text.strip()); continue
    body = strip_header(text)
    parts = (split_casebook(body) if "casebook" in f
             else split_guide(body) if "guide" in f else split_numbered(body))
    if len(parts) < 2: parts = [(f, body)]
    for title, t in parts:
        chunks.append({"source": LABELS.get(f, f), "title": title, "text": t})

out = {
    "instructions": (ROOT / "instructions.md").read_text(encoding="utf-8").strip(),
    "always": always,
    "chunks": chunks,
}
(ROOT / "page/knowledge.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
print(len(chunks), "chunks;", sum(len(c["text"]) for c in chunks), "chars")
for c in chunks: print(f"  [{c['source'][:6]}] {c['title'][:30]} ({len(c['text'])})")
