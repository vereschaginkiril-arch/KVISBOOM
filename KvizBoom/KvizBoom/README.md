# KvizBoom

## Деплой на GitHub + Render

1. Розпакуй архів і завантаж папку `KvizBoom` у GitHub-репозиторій.
2. У Render створи **New → Web Service**, підключи репозиторій.
3. Build Command: `pip install -r requirements.txt`; Start Command: `python server.py`.
4. У Render → Environment додай змінні:
   - `QB_BOT_API_SECRET` — обов’язковий довгий випадковий секрет, однаковий у Render і Telegram-боті (не менше 32 символів).
   - `GEMINI_API_KEY` — необов’язково, лише для AI-генерації та пояснень.
   - `GEMINI_MODEL` — необов’язково, типово `gemini-3.8-flash`.
   - `QB_PRO_PASSWORD` — необов’язково, постійний резервний PRO-пароль.
   - `QB_ADMIN_PASSWORD` — необов’язково, постійний резервний пароль адміна.
   - `PORT` — вручну не додавай: Render встановлює його автоматично.
5. Після деплою перевір `https://ТВІЙ-ДОМЕН.onrender.com/health`.

## Інтеграція Telegram-бота

Бот спочатку надсилає щойно згенерований код на KvizBoom, а потім показує цей код користувачу. На сайті користувач вводить його у звичайне поле PRO або адмін-пароля.

```python
import os
import requests

KVIZBOOM_URL = os.environ["KVIZBOOM_URL"].rstrip("/")
KVIZBOOM_BOT_SECRET = os.environ["KVIZBOOM_BOT_SECRET"]

def publish_access_code(code: str, purpose: str = "pro", ttl_seconds: int = 3600):
    response = requests.post(
        f"{KVIZBOOM_URL}/api/bot/access-codes",
        headers={"X-QB-BOT-SECRET": KVIZBOOM_BOT_SECRET},
        json={"code": code, "purpose": purpose, "ttl_seconds": ttl_seconds},
        timeout=15,
    )
    response.raise_for_status()
    return response.json()

# Виклик після генерації коду:
# publish_access_code(generated_code, purpose="pro", ttl_seconds=3600)
# Для адмін-коду:
# publish_access_code(generated_code, purpose="admin", ttl_seconds=600)
```

У середовищі самого Telegram-бота задай `KVIZBOOM_URL` (повна адреса Render-сайту) та `KVIZBOOM_BOT_SECRET` (те саме значення, що `QB_BOT_API_SECRET` на Render). Не вставляй секрет у відкритий код або GitHub.

### Як працює перевірка

- `POST /api/bot/access-codes` приймає код лише з правильним заголовком `X-QB-BOT-SECRET`.
- `purpose` — `pro` або `admin`; `ttl_seconds` — від 60 секунд до 7 днів (за замовчуванням 3600).
- `POST /api/verify-access` перевіряє код у відповідній зоні доступу й видаляє його після успішного використання. Повторне використання не працює.
- Постійні `QB_PRO_PASSWORD` і `QB_ADMIN_PASSWORD`, якщо задані, залишаються резервним способом входу.
- Тимчасові коди зберігаються в пам’яті процесу. Після перезапуску або нового деплою бот має повторно надіслати ще не використані коди; це не впливає на вже видані коди в активному процесі.

## Локальний запуск

```bash
pip install -r requirements.txt
# Скопіюй .env.example у .env і заповни потрібні значення
python server.py
```

Відкрий `http://localhost:8000/` або `http://localhost:8000/host.html`.
