"""Hacker News qua Algolia API (free, không cần key) — nguồn Voice of Customer cho ngách IT."""
import httpx


def search_hn(query: str, limit: int = 20) -> list[dict]:
    r = httpx.get("https://hn.algolia.com/api/v1/search", params={"query": query, "hitsPerPage": limit, "tags": "(story,comment)"}, timeout=15)
    r.raise_for_status()
    return [
        {
            "text": (h.get("comment_text") or h.get("title") or "")[:600],
            "url": f"https://news.ycombinator.com/item?id={h['objectID']}",
            "points": h.get("points") or 0,
        }
        for h in r.json().get("hits", [])
    ]
