<div align="center">

# MarkAynthing

**_Istalgan narsani_ to'g'ridan-to'g'ri brauzerda Markdown'ga aylantiring.**

[Microsoft markitdown](https://github.com/microsoft/markitdown) asosida qurilgan — fayllarni sudrab tashlang yoki havola joylang va jonli ko'rinish bilan toza Markdown oling.

![tests](https://img.shields.io/badge/tests-14_passing-3ddc97) ![python](https://img.shields.io/badge/python-3.12+-3776ab) ![docker](https://img.shields.io/badge/docker-ready-2496ed) ![license](https://img.shields.io/badge/license-MIT-blue)

[English](README.md) · [Русский](README.ru.md) · **Oʻzbekcha**

</div>

---

## Mundarija

- [Imkoniyatlar](#imkoniyatlar)
- [Tezkor boshlash](#tezkor-boshlash)
- [Docker](#docker)
- [Qanday ishlaydi](#qanday-ishlaydi)
- [Rasm tavsiflari (OpenAI)](#rasm-tavsiflari-openai)
- [Dasturlash](#dasturlash)
- [Loyiha tuzilishi](#loyiha-tuzilishi)
- [Sozlamalar](#sozlamalar)
- [Xavfsizlik](#xavfsizlik)

## Imkoniyatlar

- **Ommaviy yuklash** — bir vaqtda ko'p faylni navbatga qo'ying, parallel (3 tadan) aylantiring, har bir fayl holati ko'rinadi.
- **Ko'plab formatlar** — PDF, DOCX, PPTX, XLSX/XLS, rasmlar (OCR + EXIF), audio (transkripsiya), HTML, CSV, JSON, XML, ZIP, EPUB, Outlook MSG, hamda **URL / YouTube** havolalari.
- **Ikki tomonlama ko'rinish** — xom Markdown va tozalangan jonli ko'rinish yonma-yon; **split / preview / raw** rejimlari.
- **Bir bosishda natija** — nusxalash, bitta `.md` yuklab olish yoki **hammasini ZIP qilib yuklab olish**.
- **Rasm tavsiflari (ixtiyoriy)** — *o'zingizning* API kalitingiz bilan OpenAI orqali rasmlarga izoh.
- **Yorug' / qorong'i** mavzu, seanslar orasida saqlanadi.
- **Internetsiz ishlaydi** — JS kutubxonalar ichiga joylangan, ishga tushirishda CDN kerak emas.

## Tezkor boshlash

[uv](https://docs.astral.sh/uv/) talab qilinadi.

```bash
uv sync
uv run main.py
```

<http://127.0.0.1:8000> manzilini oching.

## Docker

```bash
docker compose up --build
```

So'ng <http://127.0.0.1:8008> manzilini oching.

Yoki Compose'siz:

```bash
docker build -t markaynthing .
docker run -p 8008:8008 markaynthing
```

Image — bu **uv** yordamidagi ko'p bosqichli yig'ish (~360 MB): bog'liqliklar va manba
alohida qatlamlarda, shuning uchun kod o'zgarishlari soniyalarda qayta yig'iladi.
Konteyner **root bo'lmagan** foydalanuvchi ostida ishlaydi va audio transkripsiya uchun
`ffmpeg` bilan keladi.

## Qanday ishlaydi

```
Brauzer (drag-drop navbati + ikki tomonlama ko'rinish)
   │  har fayl uchun bitta so'rov  ·  multipart fayl YOKI url maydoni
   ▼
FastAPI  POST /api/convert
   │  → markitdown o'rami (convert_stream / convert)
   ▼  JSON { filename, markdown, success, error, ms }
Brauzer xom matn + tozalangan ko'rinishni chizadi · ZIP brauzerda yig'iladi
```

Har bir fayl o'zining alohida so'rovi sifatida yuboriladi (bir vaqtda 3 tagacha),
shuning uchun bitta xatolik qolganlarini to'xtatmaydi va progress har bir element
bo'yicha ko'rinadi. "Hammasini yuklab olish" brauzerda arxivlanadi — server seans
holatini saqlamaydi.

## Rasm tavsiflari (OpenAI)

**Settings → Image descriptions** ni oching, uni yoqing va OpenAI API kalitingizni
joylang (ixtiyoriy ravishda model va maxsus prompt). Shundan so'ng markitdown
hujjatlaringiz ichidagi rasmlarga izoh qo'shadi.

- Kalit **faqat brauzeringizda** saqlanadi (localStorage).
- U har bir so'rov bilan yuboriladi va vaqtincha ishlatiladi — server uni **hech qachon**
  saqlamaydi.

## Dasturlash

```bash
uv run pytest          # testlarni ishga tushirish (14 ta test)
```

## Loyiha tuzilishi

```
src/markaynthing/
  app.py        # FastAPI ilovasi + /api/convert endpointi
  converter.py  # testlanadigan markitdown o'rami
  config.py     # cheklovlar / standart qiymatlar
static/         # bir sahifali interfeys (index.html, app.js, styles.css, kutubxonalar)
tests/          # pytest testlari + fixturalar
Dockerfile      # ko'p bosqichli uv yig'ish
```

## Sozlamalar

| Nima | Qayerda | Standart |
|------|---------|----------|
| Maks. yuklash hajmi | `config.MAX_UPLOAD_BYTES` | 50 MB |
| Standart LLM modeli | `config.DEFAULT_LLM_MODEL` | `gpt-4o` |
| Lokal port | `main.py` | 8000 |
| Docker porti | `Dockerfile` / `docker-compose.yml` | 8008 |

## Xavfsizlik

- markitdown server jarayonining huquqlari bilan ishlaydi. Bu bitta foydalanuvchi uchun
  lokal vosita — kirish ma'lumotlarini izolyatsiya qilmasdan ishonchsiz tarmoqlarga
  ochmang.
- Yuklamalar cheklangan (standart 50 MB), limitdan oshsa `413` qaytariladi.
- OpenAI kaliti faqat "Image descriptions" yoqilganda ishlatiladi.

---

<div align="center">
<sub>MIT litsenziyasi. FastAPI + markitdown asosida qurilgan.</sub>
</div>
