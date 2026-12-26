# MaarifX Python SDK

```bash
pip install "git+https://github.com/karahayri1324/MaariFxAPI-SDK.git#subdirectory=sdk/python"
```

```python
from maarifx import MaarifX

with MaarifX(api_key="mfx_req_...") as client:
    cozum = client.solve("soru.png", class_level="TYT")
    print(cozum.view_url or cozum.text)
```

Bütün uçlar, olaylar ve sayfada yerinde çizim için depodaki ana [README](https://github.com/karahayri1324/MaariFxAPI-SDK#readme).
