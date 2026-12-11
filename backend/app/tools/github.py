"""GitHub search — đo rủi ro bị thay thế bởi dự án open-source miễn phí."""
import os

import httpx


def search_repos(query: str, limit: int = 10) -> list[dict]:
    headers = {"Accept": "application/vnd.github+json"}
    if token := os.getenv("GITHUB_TOKEN"):
        headers["Authorization"] = f"Bearer {token}"
    r = httpx.get("https://api.github.com/search/repositories", params={"q": query, "sort": "stars", "per_page": limit}, headers=headers, timeout=15)
    r.raise_for_status()
    return [{"name": i["full_name"], "stars": i["stargazers_count"], "url": i["html_url"], "desc": i.get("description")} for i in r.json().get("items", [])]
