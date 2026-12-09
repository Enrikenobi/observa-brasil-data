import re
import unicodedata


def normalize_name(value: str) -> str:
    """Nome sem acento, minúsculo e sem pontuação, para casar fontes diferentes."""
    value = unicodedata.normalize("NFKD", value)
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    value = re.sub(r"[^a-z0-9 ]", " ", value.lower())
    return re.sub(r"\s+", " ", value).strip()


def slugify(value: str) -> str:
    """"São Paulo" -> "sao-paulo", para URLs."""
    return normalize_name(value).replace(" ", "-")
