import asyncio
import json
import os
import random
import socket
import subprocess
import time
import uuid
import hmac
import hashlib
from pathlib import Path

from aiohttp import web

BASE_DIR = Path(__file__).parent
# Minimal .env loader; secrets stay outside source control.
def load_local_env():
    env_file = BASE_DIR / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
load_local_env()
PUBLIC_DIR = BASE_DIR / "public"
UPLOAD_DIR = PUBLIC_DIR / "uploads"
QUIZZES_FILE = BASE_DIR / "quizzes.json"

MODES = {
    "classic": "Класичний",
    "team": "Командний",
    "survival": "Виживання",
    "blind": "Сліпий",
    "flag": "Захопи прапор",
    "blitz": "Бліц",
    "zen": "Дзен",
    "double": "Подвійні бали",
    "hardcore": "Хардкор",
    "chaos": "Хаос",
    "combo": "Комбо",
    "reverse": "Навпаки",
    "penalty": "Штраф",
    "escalation": "Ескалація",
    "lucky": "Фортуна",
    "freeze": "Заморозка",
    "puzzle": "Пазл",
    "type": "Введи відповідь",
    "poll": "Опитування",
    "sudden": "Раптовий раунд",
    "marathon": "Марафон",
    "steady": "Спокійний темп",
    "streak": "Серія перемог",
}

FLAG_GOAL = 3

ELIMINATION_MODES = {"survival", "hardcore"}

TEAM_NAMES = ["Червоні", "Сині", "Жовті", "Зелені"]
TEAM_COLORS = ["red", "blue", "yellow", "green"]

ALLOWED_IMAGE_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/gif": ".gif",
    "image/webp": ".webp",
}
ALLOWED_VIDEO_TYPES = {
    "video/mp4": ".mp4",
    "video/webm": ".webm",
}
ALLOWED_UPLOAD_TYPES = {**ALLOWED_IMAGE_TYPES, **ALLOWED_VIDEO_TYPES}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_VIDEO_BYTES = 30 * 1024 * 1024

SAMPLE_QUIZZES = [
    {
        "id": "sample-general",
        "title": "Загальні знання",
        "description": "Перевір свої знання з різних тем!",
        "questions": [
            {
                "question": "Яка столиця Франції?",
                "answers": ["Лондон", "Париж", "Берлін", "Мадрид"],
                "correct": 1,
                "time": 20,
            },
            {
                "question": "Скільки континентів на Землі?",
                "answers": ["5", "6", "7", "8"],
                "correct": 2,
                "time": 20,
            },
            {
                "question": "Яка найбільша планета Сонячної системи?",
                "answers": ["Земля", "Марс", "Юпітер", "Сатурн"],
                "correct": 2,
                "time": 20,
            },
            {
                "question": "Хто написав «Кобзар»?",
                "answers": ["Іван Франко", "Тарас Шевченко", "Леся Українка", "Михайло Грушевський"],
                "correct": 1,
                "time": 20,
            },
            {
                "question": "Який хімічний символ золота?",
                "answers": ["Go", "Gd", "Au", "Ag"],
                "correct": 2,
                "time": 20,
            },
        ],
    },
    {
        "id": "sample-math",
        "title": "Математика",
        "description": "Швидкі математичні задачі!",
        "questions": [
            {
                "question": "Скільки буде 7 × 8?",
                "answers": ["54", "56", "64", "48"],
                "correct": 1,
                "time": 15,
            },
            {
                "question": "Чому дорівнює π (пі) з точністю до 2 знаків?",
                "answers": ["3.14", "3.16", "3.12", "3.18"],
                "correct": 0,
                "time": 15,
            },
            {
                "question": "Скільки градусів у прямому куті?",
                "answers": ["45°", "90°", "180°", "360°"],
                "correct": 1,
                "time": 15,
            },
            {
                "question": "Яке число є парним?",
                "answers": ["13", "27", "42", "51"],
                "correct": 2,
                "time": 15,
            },
            {
                "question": "Скільки буде 12²?",
                "answers": ["124", "144", "148", "122"],
                "correct": 1,
                "time": 15,
            },
            {
                "question": "Скільки сторін у шестикутника?",
                "answers": ["5", "6", "7", "8"],
                "correct": 1,
                "time": 15,
            },
        ],
    },
    {
        "id": "sample-ukraine",
        "title": "Україна",
        "description": "Все про Україну — географія, історія, культура!",
        "questions": [
            {
                "question": "Яка найдовша річка України?",
                "answers": ["Дністер", "Південний Буг", "Дніпро", "Дунай"],
                "correct": 2,
                "time": 20,
            },
            {
                "question": "У якому році Україна проголосила незалежність?",
                "answers": ["1989", "1990", "1991", "1992"],
                "correct": 2,
                "time": 20,
            },
            {
                "question": "Яке море омиває Україну на півдні?",
                "answers": ["Балтійське", "Чорне", "Каспійське", "Азовське"],
                "correct": 1,
                "time": 20,
            },
            {
                "question": "Який національний символ України?",
                "answers": ["Калина", "Соняшник", "Тризуб", "Лелека"],
                "correct": 2,
                "time": 20,
            },
            {
                "question": "Скільки областей в Україні?",
                "answers": ["24", "25", "26", "27"],
                "correct": 0,
                "time": 20,
            },
        ],
    },
    {
        "id": "sample-space",
        "title": "Космос",
        "description": "Планети, зорі та всесвіт!",
        "questions": [
            {"question": "Яка планета найближча до Сонця?", "answers": ["Венера", "Меркурій", "Марс", "Земля"], "correct": 1, "time": 20},
            {"question": "Хто першим полетів у космос?", "answers": ["Армстронг", "Гагарін", "Леонов", "Титов"], "correct": 1, "time": 20},
            {"question": "Скільки планет у Сонячній системі?", "answers": ["7", "8", "9", "10"], "correct": 1, "time": 20},
            {"question": "Як називається наша галактика?", "answers": ["Андромеда", "Чумацький Шлях", "Туманність", "Оріон"], "correct": 1, "time": 20},
            {"question": "Яка планета має яскраві видимі кільця?", "answers": ["Марс", "Венера", "Сатурн", "Меркурій"], "correct": 2, "time": 20},
            {"question": "Що таке комета?", "answers": ["Планета", "Крижане тіло з хвостом", "Зоря", "Супутник"], "correct": 1, "time": 20},
        ],
    },
    {
        "id": "sample-animals",
        "title": "Тварини",
        "description": "Дивовижний світ тварин!",
        "questions": [
            {"question": "Яка найшвидша наземна тварина?", "answers": ["Лев", "Гепард", "Антилопа", "Кінь"], "correct": 1, "time": 20},
            {"question": "Скільки ніг у павука?", "answers": ["6", "8", "10", "12"], "correct": 1, "time": 20},
            {"question": "Яка тварина найбільша у світі?", "answers": ["Слон", "Синій кит", "Жираф", "Акула"], "correct": 1, "time": 20},
            {"question": "Хто з цих тварин ссавець?", "answers": ["Акула", "Дельфін", "Крокодил", "Пінгвін"], "correct": 1, "time": 20},
            {"question": "Що їсть панда переважно?", "answers": ["Рибу", "Бамбук", "Мед", "Фрукти"], "correct": 1, "time": 20},
            {"question": "Який птах не літає?", "answers": ["Орел", "Страус", "Голуб", "Ластівка"], "correct": 1, "time": 20},
        ],
    },
    {
        "id": "sample-history",
        "title": "Історія",
        "description": "Від давнини до сучасності!",
        "questions": [
            {"question": "У якому році почалася Друга світова війна?", "answers": ["1935", "1939", "1941", "1945"], "correct": 1, "time": 20},
            {"question": "Хто був першим президентом США?", "answers": ["Лінкольн", "Вашингтон", "Джефферсон", "Адамс"], "correct": 1, "time": 20},
            {"question": "Яка цивілізація збудувала піраміди в Гізі?", "answers": ["Римляни", "Єгиптяни", "Греки", "Майя"], "correct": 1, "time": 20},
            {"question": "У якому році впала Берлінська стіна?", "answers": ["1985", "1989", "1991", "1993"], "correct": 1, "time": 20},
            {"question": "Хто відкрив Америку для європейців у 1492?", "answers": ["Магеллан", "Колумб", "Васко да Гама", "Кук"], "correct": 1, "time": 20},
        ],
    },
    {
        "id": "sample-geography",
        "title": "Географія",
        "description": "Материки, океани та країни!",
        "questions": [
            {"question": "Який найбільший океан?", "answers": ["Атлантичний", "Індійський", "Тихий", "Північний Льодовитий"], "correct": 2, "time": 20},
            {"question": "Яка найвища гора світу?", "answers": ["Ельбрус", "Еверест", "Кіліманджаро", "Монблан"], "correct": 1, "time": 20},
            {"question": "У якій країні найбільше населення?", "answers": ["Китай", "Індія", "США", "Індонезія"], "correct": 1, "time": 20},
            {"question": "Яка найбільша гаряча пустеля?", "answers": ["Гобі", "Сахара", "Калахарі", "Атакама"], "correct": 1, "time": 20},
            {"question": "Скільки океанів на Землі?", "answers": ["4", "5", "6", "7"], "correct": 1, "time": 20},
            {"question": "Яка країна найбільша за площею?", "answers": ["Канада", "Китай", "Росія", "США"], "correct": 2, "time": 20},
        ],
    },
    {
        "id": "sample-music",
        "title": "Музика",
        "description": "Ноти, інструменти та хіти!",
        "questions": [
            {"question": "Скільки струн у стандартної гітари?", "answers": ["4", "5", "6", "7"], "correct": 2, "time": 20},
            {"question": "Який інструмент має клавіші?", "answers": ["Скрипка", "Піаніно", "Труба", "Барабан"], "correct": 1, "time": 20},
            {"question": "Скільки нот у музичній гамі?", "answers": ["5", "6", "7", "8"], "correct": 2, "time": 20},
            {"question": "Хто співав «Billie Jean»?", "answers": ["Преслі", "Джексон", "Мадонна", "Принс"], "correct": 1, "time": 20},
            {"question": "Який духовий інструмент найвищого регістру?", "answers": ["Туба", "Флейта-піколо", "Тромбон", "Валторна"], "correct": 1, "time": 20},
        ],
    },
    {
        "id": "sample-sport",
        "title": "Спорт",
        "description": "Олімпіада, рекорди та чемпіони!",
        "questions": [
            {"question": "Скільки гравців футбольної команди на полі?", "answers": ["9", "10", "11", "12"], "correct": 2, "time": 20},
            {"question": "Як часто проходять літні Олімпійські ігри?", "answers": ["Що 2 роки", "Що 3 роки", "Що 4 роки", "Що 5 років"], "correct": 2, "time": 20},
            {"question": "У який спорт грають на Вімблдоні?", "answers": ["Гольф", "Теніс", "Крикет", "Регбі"], "correct": 1, "time": 20},
            {"question": "Скільки кілець на олімпійському прапорі?", "answers": ["4", "5", "6", "7"], "correct": 1, "time": 20},
            {"question": "Який спорт називають «грою джентльменів»?", "answers": ["Крикет", "Бокс", "Хокей", "Баскетбол"], "correct": 0, "time": 20},
        ],
    },
    {
        "id": "sample-movies",
        "title": "Кіно та мультфільми",
        "description": "Улюблені герої великого екрана!",
        "questions": [
            {"question": "Хто живе в ананасі на дні океану?", "answers": ["Патрік", "Губка Боб", "Сквідвард", "Містер Крабс"], "correct": 1, "time": 20},
            {"question": "Як звати чарівника зі шрамом на лобі?", "answers": ["Рон Візлі", "Драко Мелфой", "Гаррі Поттер", "Невіл Лонгботом"], "correct": 2, "time": 20},
            {"question": "У якому мультфільмі є принцеса Ельза?", "answers": ["Крижане серце", "Рапунцель", "Моана", "Мулан"], "correct": 0, "time": 20},
            {"question": "Яку рибу шукає Марлін у «У пошуках Немо»?", "answers": ["Акулу", "Ската", "Тунця", "Рибу-клоуна"], "correct": 3, "time": 20},
            {"question": "Хто зелений огр з болота?", "answers": ["Шрек", "Фіона", "Осел", "Кіт у чоботях"], "correct": 0, "time": 20},
        ],
    },
    {
        "id": "sample-science",
        "title": "Наука",
        "description": "Цікава фізика, хімія та біологія!",
        "questions": [
            {"question": "Яка формула води?", "answers": ["CO2", "H2O", "O2", "NaCl"], "correct": 1, "time": 20},
            {"question": "Скільки кісток у дорослої людини?", "answers": ["106", "206", "306", "150"], "correct": 1, "time": 20},
            {"question": "Який газ потрібен нам для дихання?", "answers": ["Азот", "Вуглекислий газ", "Кисень", "Гелій"], "correct": 2, "time": 20},
            {"question": "Що притягує предмети до Землі?", "answers": ["Магнетизм", "Гравітація", "Тертя", "Інерція"], "correct": 1, "time": 20},
            {"question": "Який орган качає кров?", "answers": ["Легені", "Печінка", "Серце", "Нирки"], "correct": 2, "time": 20},
            {"question": "За якої температури кипить вода?", "answers": ["50°C", "90°C", "100°C", "120°C"], "correct": 2, "time": 20},
        ],
    },
    {
        "id": "sample-food",
        "title": "Смачна їжа",
        "description": "Страви та смаколики з усього світу!",
        "questions": [
            {"question": "З чого традиційно готують борщ?", "answers": ["З капусти та буряка", "З рису", "З макаронів", "З риби"], "correct": 0, "time": 20},
            {"question": "Який сир тягнеться на піці?", "answers": ["Чедер", "Моцарела", "Фета", "Пармезан"], "correct": 1, "time": 20},
            {"question": "З чого роблять суші?", "answers": ["З рису та риби", "З борошна", "З картоплі", "З кукурудзи"], "correct": 0, "time": 20},
            {"question": "Який фрукт жовтий і вигнутий?", "answers": ["Яблуко", "Банан", "Апельсин", "Ківі"], "correct": 1, "time": 20},
            {"question": "Що додають у тісто, щоб воно піднялося?", "answers": ["Сіль", "Дріжджі", "Цукор", "Оцет"], "correct": 1, "time": 20},
        ],
    },
    {
        "id": "sample-games",
        "title": "Відеоігри",
        "description": "Легенди геймінгу від Маріо до Minecraft!",
        "questions": [
            {"question": "Хто носить червону кепку і вуса у Nintendo?", "answers": ["Маріо", "Луїджі", "Лінк", "Кірбі"], "correct": 0, "time": 20},
            {"question": "У якій грі будують із блоків у кубічному світі?", "answers": ["Fortnite", "Minecraft", "Tetris", "Roblox"], "correct": 1, "time": 20},
            {"question": "Який жовтий герой їсть точки і боїться привидів?", "answers": ["Pac-Man", "Sonic", "Donkey Kong", "Q*bert"], "correct": 0, "time": 20},
            {"question": "Скільки типів фігур у Тетрісі?", "answers": ["5", "6", "7", "8"], "correct": 2, "time": 20},
            {"question": "Хто синій їжак, що бігає надзвуково?", "answers": ["Sonic", "Tails", "Knuckles", "Shadow"], "correct": 0, "time": 20},
        ],
    },
    {
        "id": "sample-dota2",
        "title": "Dota 2 — наші міди",
        "description": "Хто в класі найлютіший мідер? Перевір знання по Dota 2 і по своїх!",
        "questions": [
            {
                "question": "Хто з нашої компанії грає в Dota 2 найбільше?",
                "answers": ["Полях", "Поліна", "Котенко", "Влад"],
                "correct": [0, 1, 2],
                "time": 20,
            },
            {"question": "Правда чи ні: Поліна може будь-кому пояснити, що таке «мікро».", "answers": ["Правда", "Неправда"], "correct": 0, "time": 15},
            {"question": "Правда чи ні: Котенко грає всю ніч, а на перший урок приходить сонний.", "answers": ["Правда", "Неправда"], "correct": 0, "time": 15},
            {"question": "Скільки гравців в одній команді в Dota 2?", "answers": ["4", "5", "6", "7"], "correct": 1, "time": 20},
            {"question": "Що випадає з Roshan'а?", "answers": ["Aegis of the Immortal", "Black King Bar", "Town Portal Scroll", "Rapier"], "correct": 0, "time": 20},
            {"question": "Хто виграв The International 2021?", "answers": ["Team Spirit", "OG", "PSG.LGD", "Team Secret"], "correct": 0, "time": 20},
            {"question": "Який предмет миттєво переносить героя вперед?", "answers": ["Blink Dagger", "Boots of Speed", "Force Staff", "Euls"], "correct": 0, "time": 20},
            {"question": "Що означає «фермити»?", "answers": ["Заробляти золото й досвід, тиснувши лінії", "Бігати від ворога", "Купувати пів магазина", "Писати в чат"], "correct": 0, "time": 20},
        ],
    },
    ]


# Fixed classroom quizzes: built-in sample quizzes are read-only in the editor.
SAMPLE_QUIZZES.extend([
    {'id': 'sample-animal-life-cycles', 'title': 'Життєві цикли тварин та рослин', 'description': '', 'questions': [{'question': 'З чого зазвичай виростає нова рослина?', 'answers': ['З піску', 'З насінини', 'З каменя', 'З хмари'], 'correct': 1, 'time': 35}, {'question': 'Яка стадія метелика йде після гусені?', 'answers': ['лялечка'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['лялечка'], 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Яка послідовність розвитку метелика правильна?', 'answers': ['Яйце → лялечка → гусінь → метелик', 'Гусінь → яйце → метелик → лялечка', 'Лялечка → яйце → гусінь → метелик', 'Яйце → гусінь → лялечка → дорослий метелик'], 'correct': 3, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'З чого починається розвиток курки?', 'answers': ['яйце'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['яйце']}, {'question': 'Для чого тварини розмножуються?', 'answers': ['Щоб припинити ріст', 'Щоб з’являлося нове покоління', 'Щоб не було потомства', 'Щоб змінити вид кожної особини'], 'correct': 1, 'time': 35}, {'question': 'Хто народжує живих дитинчат?', 'answers': ['Курка', 'Риба', 'Кішка', 'Метелик'], 'correct': 2, 'time': 35}, {'question': 'Хто вигодовує маленьких кошенят молоком?', 'answers': ['кішка'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['кішка', 'кицька', 'мама-кішка', 'мама кішка', 'мама']}, {'question': 'Яка стадія є першою в життєвому циклі більшості птахів?', 'answers': ['Камінь', 'Лялечка', 'Гусінь', 'Яйце'], 'correct': 3, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_life_cycle.jpg'}, {'question': 'Яка частина рослини гарно пахне та має пелюстки?', 'answers': ['Корінь', 'Стебло', 'Квітка', 'Насінина'], 'correct': 2, 'time': 35}, {'question': 'Хто вилітає з лялечки?', 'answers': ['метелик'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['метелик', 'метелика', 'метелики'], 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Що відбувається з хвостом пуголовка під час розвитку жаби?', 'answers': ['Поступово зникає', 'Перетворюється на панцир', 'Стає довшим усе життя', 'Перетворюється на крило'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Яка рослина може розмножуватися бульбами?', 'answers': ['Береза', 'Соняшник', 'Пшениця', 'Картопля'], 'correct': 3, 'time': 35}, {'question': 'Що забезпечує яйце птаха для зародка?', 'answers': ['Готові крила', 'Здатність літати', 'Захист і запас поживних речовин', 'Молоко'], 'correct': 2, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_life_cycle.jpg'}, {'question': 'Що виростає на яблуні після квітки?', 'answers': ['яблуко'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['яблуко', 'яблука', 'яблучко']}, {'question': 'Яка стадія є характерною для повного перетворення комах?', 'answers': ['Лялечка', 'Німфа', 'Пташеня', 'Пуголовок'], 'correct': 0, 'time': 35}, {'question': 'Що можна посадити, щоб виросла нова рослина?', 'answers': ['Камінь', 'Насінину', 'Пісок', 'Лід'], 'correct': 1, 'time': 35}, {'question': 'Яка комаха стрибає в траві й стрекоче?', 'answers': ['коник'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['коник', 'коники', 'коника', 'цвіркун', 'сарана'], 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Що добре вміє робити коник?', 'answers': ['Плести павутину', 'Ловити рибу', 'Високо стрибати', 'Рити нори'], 'correct': 2, 'time': 35}, {'question': 'Яка тварина проходить стадію пуголовка?', 'answers': ['Кіт', 'Метелик', 'Курка', 'Жаба'], 'correct': 3, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Яка тварина спочатку живе у воді з хвостиком, а потім стрибає по суші?', 'answers': ['жаба'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['жаба', 'жабка', 'жаби']}, {'question': 'Який спосіб поширення насіння має кульбаба?', 'answers': ['Тваринами лише під землею', 'Самостійним плаванням', 'Вітром', 'Течією лави'], 'correct': 2, 'time': 35}, {'question': 'Де зазвичай живе коник?', 'answers': ['У траві', 'У глибокій воді', 'Під снігом', 'У печері'], 'correct': 0, 'time': 35}, {'question': 'Що ми садимо в землю, щоб виросла квасоля?', 'answers': ['насіння'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['насіння', 'насінина', 'насінину', 'квасоля', 'квасолину', 'зернятко']}, {'question': 'Що робить гусінь у життєвому циклі метелика?', 'answers': ['Вигодовує пташенят', 'Відкладає яйця', 'Активно живиться та росте', 'Перетворюється на пуголовка'], 'correct': 2, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Яка ягода червона, солодка й росте низько на грядці?', 'answers': ['Банан', 'Ананас', 'Кавун', 'Суниця'], 'correct': 3, 'time': 35}, {'question': 'Яка стадія метелика живиться листям і активно росте?', 'answers': ['гусінь'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['гусінь'], 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Хто переносить пилок з квітки на квітку?', 'answers': ['Рибка', 'Бджола', 'Камінь', 'Мотузка'], 'correct': 1, 'time': 35}, {'question': 'Що виростає з зародкового корінця?', 'answers': ['Квітка', 'Листок', 'Корінь', 'Плід'], 'correct': 2, 'time': 35}, {'question': 'Що зазвичай потрібне насінині для проростання?', 'answers': ['Вода, тепло й кисень', 'Тільки добриво', 'Лише яскраве світло', 'Мороз і темрява'], 'correct': 0, 'time': 35}, {'question': 'Чим поливають насінину, щоб вона проросла?', 'answers': ['вода'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['вода', 'водою', 'водичкою', 'водичка']}, {'question': 'Що виростає з маленької насінини?', 'answers': ['Камінь', 'Пісок', 'Рослина', 'Вода'], 'correct': 2, 'time': 35}, {'question': 'Яка пора року після осені, холодна й зі снігом?', 'answers': ['зима'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['зима', 'зимою', 'взимку']}, {'question': 'Що виросте, якщо посадити насінину квасолі?', 'answers': ['Яблуня', 'Рослина квасолі', 'Кущ малини', 'Береза'], 'correct': 1, 'time': 35}, {'question': 'Як називається личинка жаби?', 'answers': ['пуголовок'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['пуголовок'], 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Де починає життя жаба?', 'answers': ['На дереві', 'У нірці', 'У гнізді', 'У воді'], 'correct': 3, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Хто з’являється з ікри жаби?', 'answers': ['Курча', 'Пуголовок', 'Метелик', 'Кошеня'], 'correct': 1, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Куди потрібно посадити насінину, щоб вона проросла?', 'answers': ['У землю', 'На стіл', 'У шафу', 'В кишеню'], 'correct': 0, 'time': 35}, {'question': 'З чого з’являється маленька рибка?', 'answers': ['ікра'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['ікра', 'ікринка', 'ікри', 'ікринки', 'з ікри', 'з ікринки']}, {'question': 'Що потрібно рослині для росту?', 'answers': ['Лише лід', 'Вода й сонце', 'Лише цукерки', 'Тільки камінці'], 'correct': 1, 'time': 35}, {'question': 'Що всередині яблука можна посадити в землю?', 'answers': ['насіння'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['насіння', 'насінина', 'насінину', 'зернятко', 'зерня', 'кісточка']}, {'question': 'Де сидить пташеня, поки воно ще не народилося?', 'answers': ['У лапках', 'У воді', 'У траві', 'В яйці'], 'correct': 3, 'time': 35}, {'question': 'Що потрібне насінині для проростання: тепло чи холод?', 'answers': ['тепло'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['тепло', 'тепла', 'тепле', 'теплота']}, {'question': 'Як розвивається курча?', 'answers': ['Усередині яйця', 'У материнській цибулині', 'У лялечці', 'У воді як пуголовок'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_life_cycle.jpg'}, {'question': 'Що зеленіє на деревах навесні?', 'answers': ['листя'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['листя', 'листочки', 'листок', 'листки']}, {'question': 'Що утворюється після запилення та запліднення квітки?', 'answers': ['Нові листки відразу', 'Насіння', 'Спори', 'Кореневі волоски'], 'correct': 1, 'time': 35}, {'question': 'Яка частина рослини першою зазвичай з’являється з насінини вниз?', 'answers': ['корінь'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['корінь']}, {'question': 'Яка умова допомагає пилку переноситися між квітками?', 'answers': ['Вітер або комахи', 'Лише темрява', 'Відсутність повітря', 'Замерзання квітки'], 'correct': 0, 'time': 35}, {'question': 'Яка комаха збирає нектар із квітів і робить мед?', 'answers': ['бджола'], 'correct': 0, 'time': 35, 'inputAnswer': True, 'acceptedAnswers': ['бджола', 'бджоли', 'бджілка', 'бджола медоносна']}, {'question': 'Яка частина рослини буває смачною, наприклад яблуко?', 'answers': ['Корінь', 'Пилок', 'Стебло', 'Плід'], 'correct': 3, 'time': 35}, {'question': 'Що відбувається після вилуплення пташеняти?', 'answers': ['Воно росте й розвивається до дорослого птаха', 'Воно стає лялечкою', 'Воно перетворюється на рибу', 'Його розвиток одразу завершується'], 'correct': 0, 'time': 35}]},
    {
        "id": "sample-animal-life-cycles-check",
        "title": "Життєві цикли тварин — контрольний тест 🔒",
        "description": "23 нові питання з фото та GIF. Контрольний тест фіксований і не редагується.",
        "questions": [{'question': 'Яке зображення показує життєвий цикл метелика?', 'answers': ['Метелик', 'Жаба', 'Курка', 'Лосось'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg', 'answerImages': ['https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg', 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg', 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_life_cycle.jpg', 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_the_Atlantic_salmon_(simplified).gif']}, {'question': 'Яка стадія метелика зазвичай майже нерухома та захищена оболонкою?', 'answers': ['Лялечка', 'Гусінь', 'Яйце', 'Доросла особина'], 'correct': 0, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Що робить дорослий метелик після виходу з лялечки, коли його крила розправляться?', 'answers': ['Літає, живиться та розмножується', 'Перетворюється на пуголовка', 'Скидає пір’я', 'Будує мушлю'], 'correct': 0, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Чому гусінь активно живиться?', 'answers': ['Щоб рости й накопичувати поживні речовини', 'Щоб відразу відкласти ікру', 'Щоб виростити зябра', 'Щоб утворити пір’я'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Яка з наведених тварин має стадію лялечки?', 'answers': ['Метелик', 'Жаба', 'Курка', 'Кіт'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Що з’являється з ікринок жаби?', 'answers': ['Пуголовки', 'Курчата', 'Гусінь', 'Німфи'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Яким органом дихання користується пуголовок на ранньому етапі?', 'answers': ['Зябрами', 'Легенями дорослої жаби', 'Трахеями комах', 'Пір’ям'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Яка зміна відбувається під час перетворення пуголовка на жабу?', 'answers': ['Розвиваються кінцівки й зникає хвіст', 'Виростають крила', 'Утворюється лялечка', 'З’являється шерсть'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Де розвиваються яйця багатьох жаб?', 'answers': ['У воді', 'У гнізді на дереві', 'У шерсті матері', 'У сухій норі без вологи'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Який орган допомагає дорослій жабі дихати на суші?', 'answers': ['Легені та шкіра', 'Зябра все життя', 'Тільки трахеї', 'Пір’яні мішки'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Що є спільним для життєвого циклу курки та метелика?', 'answers': ['Початок розвитку відбувається в яйці', 'Обидва мають стадію лялечки', 'Обидва є ссавцями', 'Обидва народжують живих дитинчат'], 'correct': 0, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_life_cycle.jpg'}, {'question': 'Що відбувається з курчам після вилуплення?', 'answers': ['Воно росте й стає дорослою птицею', 'Воно перетворюється на лялечку', 'Воно стає пуголовком', 'Воно більше не росте'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_life_cycle.jpg'}, {'question': 'Яке твердження про ссавців правильне?', 'answers': ['Більшість народжує живих дитинчат і вигодовує їх молоком', 'Усі відкладають яйця у воду', 'Усі проходять стадію лялечки', 'Усі мають зябра'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Rabbit_with_young.jpg'}, {'question': 'Яка тварина є прикладом ссавця?', 'answers': ['Заєць', 'Метелик', 'Короп', 'Жаба'], 'correct': 0, 'time': 30, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Rabbit_with_young.jpg'}, {'question': 'Яка послідовність характерна для комах із неповним перетворенням?', 'answers': ['Яйце → німфа → доросла особина', 'Яйце → гусінь → лялечка → доросла особина', 'Ікра → пуголовок → жаба', 'Яйце → курча → курка'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Ovo-ninfa-adulto_Inseto_com_metamorfose_incompleta.jpg'}, {'question': 'Чи має німфа коника стадію лялечки?', 'answers': ['Ні, розвиток відбувається без лялечки', 'Так, завжди має', 'Лялечка є лише у воді', 'Лялечка з’являється після дорослої стадії'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Ovo-ninfa-adulto_Inseto_com_metamorfose_incompleta.jpg'}, {'question': 'Яка з цих тварин проходить повне перетворення?', 'answers': ['Жук', 'Коник', 'Тарган', 'Бабка'], 'correct': 0, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Ant_life_cycle.jpg'}, {'question': 'Що означає слово «личинка» у розвитку комах?', 'answers': ['Молода стадія, що вилуплюється з яйця й відрізняється від дорослої', 'Доросла комаха після розмноження', 'Яйце з зародком', 'Стадія зимового сну'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Ant_life_cycle.jpg'}, {'question': 'Яка роль дорослої особини у життєвому циклі більшості тварин?', 'answers': ['Розмноження та продовження покоління', 'Перетворення на інший вид', 'Припинення існування виду', 'Повернення до стадії зародка'], 'correct': 0, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Rabbit_with_young.jpg'}, {'question': 'Чому життєвий цикл називають циклом?', 'answers': ['Бо дорослі особини дають початок новому поколінню', 'Бо кожна тварина рухається по колу', 'Бо всі стадії повторюються щодня', 'Бо тварини ніколи не старіють'], 'correct': 0, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Який етап іде безпосередньо перед дорослою особиною у метелика?', 'answers': ['Лялечка', 'Яйце', 'Пуголовок', 'Німфа'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Яка тварина має життєвий цикл з мальком?', 'answers': ['Риба', 'Метелик', 'Курка', 'Заєць'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_the_Atlantic_salmon_(simplified).gif'}, {'question': 'Як називається молода риба, що вже вилупилася з ікри?', 'answers': ['Мальок', 'Гусінь', 'Курча', 'Лялечка'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_the_Atlantic_salmon_(simplified).gif'}]
    },
    {
        "id": "sample-animal-life-cycles-extra",
        "title": "Життєві цикли тварин — додатковий тест 🔒",
        "description": "30 нових питань про риб, птахів, плазунів, комах і ссавців. Інші завдання, фото та GIF. Фіксований тест.",
        "questions": [{'question': 'Яка тварина розвивається з яйця, а потім проходить стадію німфи?', 'answers': ['Жаба', 'Метелик', 'Бабка', 'Курка'], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Dragonfly_life_cycle_en.svg'}, {'question': 'Впиши стадію розвитку комахи, яка виходить з яйця у метелика.', 'answers': ['Гусінь'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['гусінь', 'личинка'], 'time': 40}, {'question': 'Яка тварина має стадію личинки, що живиться деревиною?', 'answers': ['Деякі жуки-вусачі', 'Жаби', 'Дельфіни', 'Курки'], 'correct': 0, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Beetle_larva.jpg'}, {'question': 'Яка стадія розвитку йде після личинки у комара?', 'answers': ['Мальок', 'Німфа', 'Пуголовок', 'Лялечка'], 'correct': 3, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Mosquito_life_cycle_en.svg'}, {'question': 'Яка тварина народжує живих дитинчат?', 'answers': ['Черепаха', 'Метелик', 'Курка', 'Кіт'], 'correct': 3, 'time': 30}, {'question': 'Як називається період розвитку пташеняти всередині яйця?', 'answers': ['Метаморфоз', 'Линяння', 'Ембріональний розвиток', 'Німфальна стадія'], 'correct': 2, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_embryo_development.jpg'}, {'question': 'Де морські черепахи зазвичай відкладають яйця?', 'answers': ['У мушлях молюсків', 'На листках дерев', 'У піску на березі', 'У прісноводних калюжах'], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Sea_turtle_nest.jpg'}, {'question': 'Яка послідовність розвитку комара правильна?', 'answers': ['Ікра → мальок → дорослий комар', 'Яйце → личинка → лялечка → дорослий комар', 'Яйце → гусінь → дорослий комар', 'Яйце → німфа → дорослий комар'], 'correct': 1, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Mosquito_life_cycle_en.svg'}, {'question': 'Впиши, як називається процес значної зміни будови тіла під час розвитку жаби чи метелика.', 'answers': ['Метаморфоз'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['метаморфоз', 'перетворення'], 'time': 45}, {'question': 'Як змінюється цуценя протягом росту?', 'answers': ['Збільшується, змінюються пропорції тіла й поведінка', 'Відрощує шість ніг', 'Перетворюється на лялечку', 'Стає пуголовком'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Puppies_growing.jpg'}, {'question': 'Де зазвичай розвивається ікра більшості кісткових риб?', 'answers': ['У коконі на гілці', 'У сухому ґрунті', 'У воді', 'У материнському молоці'], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Fish_eggs.jpg'}, {'question': 'Впиши назву стадії розвитку метелика між гусінню та дорослим метеликом.', 'answers': ['Лялечка'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['лялечка', 'лялька'], 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_pupa.jpg'}, {'question': 'Яка ознака допомагає малькам риб плавати?', 'answers': ['Плавці та хвіст', 'Крила та пір’я', 'Легені й лапи', 'Шість ніг'], 'correct': 0, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Fish_fry.jpg'}, {'question': "Яка стадія з'являється після яйця у комара?", 'answers': ['Лялечка метелика', 'Німфа коника', 'Личинка', 'Мальок'], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Mosquito_life_cycle_en.svg'}, {'question': 'Що допомагає черепасі захищати тіло протягом життя?', 'answers': ['Панцир', 'Хітинова лялечка', 'Луска метелика', "Пір'я"], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Turtle_hatching.jpg'}, {'question': 'Як називають дуже раннє дитинча кенгуру?', 'answers': ['Пуголовок', 'Мальок', 'Німфа', 'Джої'], 'correct': 3, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Kangaroo_joey.jpg'}, {'question': 'Що відбувається з жуком після стадії лялечки?', 'answers': ["З'являється пуголовок", 'Виходить доросла комаха', 'Вилуплюється курча', 'Народжується мальок'], 'correct': 1, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Beetle_life_cycle.svg'}, {'question': 'Навіщо деякі тварини відкладають багато яєць?', 'answers': ['Щоб кожне яйце стало дорослою особиною одразу', 'Щоб потомство не потребувало середовища', 'Щоб не було розвитку', 'Це підвищує шанс, що частина потомства виживе'], 'correct': 3, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Frog_spawn.jpg'}, {'question': 'Яка тварина має зовнішній розвиток у яйці та не проходить метаморфоз?', 'answers': ['Жаба', 'Курка', 'Комар', 'Метелик'], 'correct': 1, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_life_cycle.jpg'}, {'question': 'Як розмножуються багато равликів?', 'answers': ['Утворюють лялечку', 'Відкладають ікру з мальками', 'Народжують пуголовків', 'Відкладають яйця'], 'correct': 3, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Snail_eggs.jpg'}, {'question': 'Як називається молода жаба, яка вже має ноги, але ще зберігає хвіст?', 'answers': ['Лялечка', 'Мальок', 'Німфа', 'Жабеня'], 'correct': 3, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Froglet.jpg'}, {'question': 'У якому середовищі живуть личинки комарів?', 'answers': ['Усередині насіння', 'У сухому піску', 'У воді', "На пір'ї птахів"], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Mosquito_larva.jpg'}, {'question': 'Яка тварина розвивається без стадії лялечки?', 'answers': ['Коник', 'Комар', 'Метелик', 'Хрущ'], 'correct': 0, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Grasshopper.jpg'}, {'question': 'Яка послідовність розвитку лосося правильна?', 'answers': ['Мальок → ікра → доросла риба', 'Ікра → мальок → молода риба → доросла риба', 'Яйце → гусінь → лялечка → риба', 'Ікра → пуголовок → доросла риба'], 'correct': 1, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_the_Atlantic_salmon_(simplified).gif'}, {'question': 'Як називається молодь риб після переходу до самостійного живлення?', 'answers': ['Мальки', 'Пуголовки', 'Німфи', 'Лялечки'], 'correct': 0, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_the_Atlantic_salmon_(simplified).gif'}, {'question': 'Впиши, де розвивається зародок більшості птахів.', 'answers': ['У яйці'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['у яйці', 'в яйці', 'яйце'], 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_embryo_development.jpg'}, {'question': 'Чим німфа бабки відрізняється від дорослої бабки?', 'answers': ['Має пір’я замість крил', 'Є нерухомою лялечкою', 'Вигодовує малят молоком', 'Живе у воді та ще не має розвинених крил'], 'correct': 3, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Dragonfly_life_cycle_en.svg'}, {'question': 'Чому розвиток жаби називають непрямим?', 'answers': ['Жаба відразу народжується дорослою', 'Молодий пуголовок помітно відрізняється від дорослої жаби', 'У жаби немає молодої стадії', 'Жаба проходить стадію лялечки'], 'correct': 1, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Tadpole_development.jpg'}, {'question': 'Який спосіб розмноження характерний для більшості жаб?', 'answers': ['Розмноження лялечками', 'Відкладання ікри у воду', 'Відкладання сухих яєць у шерсть', 'Народження пташенят'], 'correct': 1, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Frog_spawn.jpg'}, {'question': 'Що відбувається з пташеням після вилуплення?', 'answers': ['Воно стає лялечкою', 'Воно перетворюється на рибу', 'Воно проходить стадію гусені', 'Воно росте та розвивається у дорослого птаха'], 'correct': 3, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Bird_nestlings.jpg'}, {'question': 'Що є характерним для розвитку собаки?', 'answers': ['Є стадія німфи', 'Молодь вилуплюється з ікри', 'Зародок розвивається в організмі матері', 'Є стадія лялечки'], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Dog_puppies.jpg'}, {'question': 'Яка ознака характерна для плазунів на ранніх етапах розвитку?', 'answers': ['Усі починають життя як пуголовки', 'Дитинчата зазвичай схожі на дорослих', 'Усі мають зябра', "Обов'язково є стадія лялечки"], 'correct': 1, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Turtle_hatching.jpg'}, {'question': 'Яка послідовність розвитку птаха є правильною?', 'answers': ['Ікра → мальок → дорослий птах', 'Яйце → гусінь → лялечка → птах', 'Яйце із зародком → пташеня → дорослий птах', 'Пташеня → яйце → зародок'], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Bird_nestlings.jpg'}, {'question': 'Впиши, як називається молода жаба після стадії пуголовка.', 'answers': ['Жабеня'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['жабеня', 'жабка'], 'time': 40}, {'question': 'Де зазвичай відкладає ікру жаба?', 'answers': ['У шерсті', 'У воді', 'У гнізді на дереві', 'У сухому піску'], 'correct': 1, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Frog_spawn.jpg'}, {'question': 'Як називається рання стадія розвитку риби після вилуплення з ікри?', 'answers': ['Пуголовок', 'Гусінь', 'Німфа', 'Личинка'], 'correct': 3, 'time': 35, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Fish_larva.jpg'}, {'question': 'Яка послідовність розвитку жаби правильна?', 'answers': ['Ікра → мальок → доросла жаба', 'Яйце → гусінь → лялечка → жаба', 'Ікра → пуголовок → жабеня → доросла жаба', 'Пуголовок → яйце → жаба'], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Яка ознака свідчить про прямий розвиток тварини?', 'answers': ['Є стадія пуголовка', 'Є личинка, що зовсім не схожа на дорослу тварину', 'Молодь подібна до дорослої особини, але менша', "Обов'язково є лялечка"], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Hedgehog_hoglets.jpg'}, {'question': 'Впиши назву процесу, під час якого комаха змінює будову тіла впродовж розвитку.', 'answers': ['Метаморфоз'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['метаморфоз', 'перетворення'], 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Де проходить ранній розвиток личинки бабки?', 'answers': ['У шерсті', 'У мушлі равлика', 'У воді', 'У сухому гнізді'], 'correct': 2, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Dragonfly_life_cycle_en.svg'}, {'question': 'Яка особливість розвитку кенгуру відрізняє його від більшості інших ссавців?', 'answers': ['Дитинча має зябра', 'Дитинча продовжує розвиток у сумці матері', 'Дитинча вилуплюється з ікри', 'Дитинча проходить стадію лялечки'], 'correct': 1, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Kangaroo_joey_in_pouch.jpg'}, {'question': 'Що забезпечує зародок птаха поживними речовинами під час розвитку в яйці?', 'answers': ['Нектар', 'Жовток', 'Пилок', 'Листя'], 'correct': 1, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_egg_diagram.svg'}, {'question': 'Що виходить із яйця черепахи?', 'answers': ['Пуголовок', 'Личинка комара', 'Гусінь', 'Маленька черепаха'], 'correct': 3, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Sea_turtle_hatchling.jpg'}, {'question': 'Яка стадія є характерною для розвитку морського їжака?', 'answers': ['Курча', 'Плаваюча личинка', 'Лялечка', 'Гусінь'], 'correct': 1, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Sea_urchin_larva.jpg'}, {'question': 'Як називається процес перетворення личинки на дорослу комаху через лялечку?', 'answers': ['Линяння птахів', 'Запліднення', 'Повне перетворення', 'Зимова сплячка'], 'correct': 2, 'time': 35}, {'question': 'Впиши назву молодої риби.', 'answers': ['Мальок'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['мальок', 'малек'], 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Fish_fry.jpg'}, {'question': 'Яка група тварин має зовнішнє запліднення у багатьох видів?', 'answers': ['Усі комахи', 'Кісткові риби', 'Усі птахи', 'Більшість ссавців'], 'correct': 1, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Fish_spawning.jpg'}, {'question': 'Впиши групу тварин, до якої належать кажан і дельфін.', 'answers': ['Ссавці'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['ссавці', 'ссавець'], 'time': 40}, {'question': 'Що вилуплюється з яєць наземного равлика?', 'answers': ['Пуголовки', 'Маленькі равлики', 'Німфи', 'Гусінь'], 'correct': 1, 'time': 45, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Baby_snails.jpg'}, {'question': 'Яке зображення показує стадії розвитку метелика?', 'answers': ['Яйце, гусінь, лялечка, метелик', 'Яйце, курча, курка', 'Ікра, мальок, доросла риба', 'Зародок, дитинча, дорослий заєць'], 'correct': 0, 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}, {'question': 'Впиши, як називається місце, де жаби відкладають ікру.', 'answers': ['Вода'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['вода', 'у воді', 'водойма', 'у водоймі'], 'time': 35}, {'question': 'Впиши назву молодого птаха, який щойно вилупився з яйця.', 'answers': ['Пташеня'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['пташеня', 'пташенята'], 'time': 35}, {'question': 'Впиши, як називається тверда зовнішня оболонка яйця птаха.', 'answers': ['Шкаралупа'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['шкаралупа'], 'time': 35}, {'question': 'Впиши назву стадії розвитку жаби, яка виходить з ікри.', 'answers': ['Пуголовок'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['пуголовок', 'пуголовки'], 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Life_cycle_of_frogs_or_toads.jpg'}, {'question': 'Впиши, як називається процес виходу пташеняти з яйця.', 'answers': ['Вилуплення'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['вилуплення', 'вилуплювання'], 'time': 40}, {'question': 'Впиши назву молодої стадії метелика, яка активно живиться листям.', 'answers': ['Гусінь'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['гусінь', 'личинка'], 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Caterpillar.jpg'}, {'question': 'Впиши, як називається тварина, що виходить із лялечки метелика.', 'answers': ['Метелик'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['метелик', 'дорослий метелик', 'імаго'], 'time': 40, 'image': 'https://commons.wikimedia.org/wiki/Special:FilePath/Butterfly_life_cycle_diagram_in_English.svg'}]
    },
])



SAMPLE_QUIZZES.append({'id': 'sample-chem7-40', 'title': 'Хімія 7 клас — елементи та вчені', 'description': '80 питань: символи елементів, періодична таблиця, атоми та відомі вчені. Фіксований тест.', 'questions': [{'question': 'Хто запропонував періодичну систему хімічних елементів?', 'answers': ['Дмитро Менделєєв', 'Антуан Лавуазьє', 'Джон Дальтон', 'Ернест Резерфорд'], 'correct': 0, 'time': 25}, {'question': 'Який учений вважається одним із засновників сучасної хімії та сформулював закон збереження маси?', 'answers': ['Ісаак Ньютон', 'Антуан Лавуазьє', 'Майкл Фарадей', 'Нільс Бор'], 'correct': 1, 'time': 25}, {'question': 'Який символ має Оксиген?', 'answers': ['H', 'N', 'O', 'C'], 'correct': 2, 'time': 25}, {'question': 'Який символ має Гідроген?', 'answers': ['He', 'Hg', 'H', 'Ho'], 'correct': 2, 'time': 25}, {'question': 'Який елемент позначають символом Fe?', 'answers': ['Флуор', 'Ферум (залізо)', 'Фосфор', 'Францій'], 'correct': 1, 'time': 25}, {'question': 'Який елемент позначають символом Na?', 'answers': ['Неон', 'Нітроген', 'Нікель', 'Натрій'], 'correct': 3, 'time': 25}, {'question': 'Який символ має Карбон?', 'answers': ['Ca', 'Cl', 'C', 'Cu'], 'correct': 2, 'time': 25}, {'question': 'Який символ має золото?', 'answers': ['Ag', 'Al', 'Ar', 'Au'], 'correct': 3, 'time': 25}, {'question': 'Який символ має срібло?', 'answers': ['Au', 'Ag', 'S', 'Si'], 'correct': 1, 'time': 25}, {'question': 'Який елемент позначають символом K?', 'answers': ['Калій', 'Кальцій', 'Криптон', 'Кобальт'], 'correct': 0, 'time': 25}, {'question': 'Який символ має Хлор?', 'answers': ['C', 'Cr', 'Cl', 'Co'], 'correct': 2, 'time': 25}, {'question': 'Який елемент позначають символом He?', 'answers': ['Гідроген', 'Гелій', 'Гольмій', 'Гафній'], 'correct': 1, 'time': 25}, {'question': 'Який символ має Нітроген?', 'answers': ['Ne', 'Ni', 'Na', 'N'], 'correct': 3, 'time': 25}, {'question': 'Який елемент позначають символом Cu?', 'answers': ['Кальцій', 'Кобальт', 'Купрум (мідь)', 'Карбон'], 'correct': 2, 'time': 25}, {'question': 'Який символ має Кальцій?', 'answers': ['C', 'Cl', 'K', 'Ca'], 'correct': 3, 'time': 25}, {'question': 'Який елемент позначають символом S?', 'answers': ['Силіцій', 'Сульфур (сірка)', 'Срібло', 'Скандій'], 'correct': 1, 'time': 25}, {'question': 'Що показує хімічний символ?', 'answers': ['Назву певного хімічного елемента', 'Колір речовини', 'Температуру кипіння', 'Кількість сумішей'], 'correct': 0, 'time': 25}, {'question': 'Скільки хімічних елементів містить сучасна періодична таблиця?', 'answers': ['92', '100', '118', '150'], 'correct': 2, 'time': 25}, {'question': 'Як називають горизонтальний ряд у періодичній таблиці?', 'answers': ['Група', 'Період', 'Молекула', 'Формула'], 'correct': 1, 'time': 25}, {'question': 'Як називають вертикальний стовпчик у періодичній таблиці?', 'answers': ['Період', 'Ряд', 'Суміш', 'Група'], 'correct': 3, 'time': 25}, {'question': 'Хто створив одну з перших наукових атомних теорій у XIX столітті?', 'answers': ['Дмитро Менделєєв', 'Марія Кюрі', 'Джон Дальтон', 'Луї Пастер'], 'correct': 2, 'time': 30}, {'question': 'Який учений відкрив електрон?', 'answers': ['Джеймс Чедвік', 'Дмитро Менделєєв', 'Галілео Галілей', 'Джозеф Джон Томсон'], 'correct': 3, 'time': 30}, {'question': 'Хто відкрив нейтрон?', 'answers': ['Ернест Резерфорд', 'Джеймс Чедвік', 'Джон Дальтон', 'Антуан Лавуазьє'], 'correct': 1, 'time': 30}, {'question': 'Який учений досліджував будову атомного ядра та відкрив атомне ядро?', 'answers': ['Ернест Резерфорд', 'Нільс Бор', 'Майкл Фарадей', 'Роберт Бойль'], 'correct': 0, 'time': 30}, {'question': 'Який елемент має символ Mg?', 'answers': ['Манган', 'Меркурій', 'Магній', 'Молібден'], 'correct': 2, 'time': 30}, {'question': 'Який символ має Фосфор?', 'answers': ['F', 'P', 'Fe', 'Pb'], 'correct': 1, 'time': 30}, {'question': 'Який елемент позначають символом Al?', 'answers': ['Аргон', 'Астат', 'Актиній', 'Алюміній'], 'correct': 3, 'time': 30}, {'question': 'Який символ має Натрій?', 'answers': ['N', 'Ne', 'Na', 'Ni'], 'correct': 2, 'time': 30}, {'question': 'Який елемент є рідким металом за кімнатної температури?', 'answers': ['Залізо', 'Мідь', 'Алюміній', 'Ртуть'], 'correct': 3, 'time': 30}, {'question': 'Який газ потрібен людині для дихання?', 'answers': ['Азот', 'Кисень', 'Гелій', 'Водень'], 'correct': 1, 'time': 30}, {'question': 'Який елемент найпоширеніший у Всесвіті?', 'answers': ['Гідроген', 'Оксиген', 'Карбон', 'Ферум'], 'correct': 0, 'time': 30}, {'question': 'Що записують у хімічній формулі за допомогою індексу внизу?', 'answers': ['Колір елемента', 'Температуру речовини', 'Кількість атомів елемента в частинці', 'Назву лабораторії'], 'correct': 2, 'time': 30}, {'question': 'Яка формула води?', 'answers': ['CO₂', 'H₂O', 'O₂', 'NaCl'], 'correct': 1, 'time': 30}, {'question': 'Яка формула вуглекислого газу?', 'answers': ['H₂O', 'O₂', 'HCl', 'CO₂'], 'correct': 3, 'time': 30}, {'question': 'Який елемент має символ C і входить до складу всіх органічних речовин?', 'answers': ['Кальцій', 'Купрум', 'Карбон', 'Хлор'], 'correct': 2, 'time': 30}, {'question': 'Що таке хімічний елемент?', 'answers': ['Будь-яка суміш речовин', 'Окрема молекула води', 'Речовина певного кольору', 'Вид атомів з однаковим зарядом ядра'], 'correct': 3, 'time': 30}, {'question': 'Яка частинка має від’ємний електричний заряд?', 'answers': ['Протон', 'Електрон', 'Нейтрон', 'Атомне ядро'], 'correct': 1, 'time': 30}, {'question': 'Яка частинка має додатний електричний заряд?', 'answers': ['Протон', 'Електрон', 'Нейтрон', 'Молекула'], 'correct': 0, 'time': 30}, {'question': 'Де розташовані протони й нейтрони в атомі?', 'answers': ['На зовнішній оболонці', 'Між атомами', 'В атомному ядрі', 'У молекулі води'], 'correct': 2, 'time': 30}, {'question': 'Для чого Менделєєв упорядкував хімічні елементи?', 'answers': ['Щоб поділити їх за кольорами', 'Щоб показати закономірності їхніх властивостей', 'Щоб визначити їхню ціну', 'Щоб замінити хімічні формули'], 'correct': 1, 'time': 30}, {'question': 'Впиши назву хімічного елемента, який позначають символом Mg.', 'answers': ['Магній'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['магній'], 'time': 40}, {'question': 'Впиши хімічний символ Магнію.', 'answers': ['Mg'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['mg'], 'time': 40}, {'question': 'Впиши назву елемента із символом Fe.', 'answers': ['Ферум'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['ферум', 'залізо'], 'time': 40}, {'question': 'Впиши символ хімічного елемента Купрум.', 'answers': ['Cu'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['cu'], 'time': 40}, {'question': 'Який елемент має символ Zn?', 'answers': ['Цинк', 'Цирконій', 'Золото', 'Натрій'], 'correct': 0, 'time': 30}, {'question': 'Впиши назву елемента із символом Ag.', 'answers': ['Аргентум'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['аргентум', 'срібло'], 'time': 40}, {'question': 'Впиши символ Ауруму (золота).', 'answers': ['Au'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['au'], 'time': 40}, {'question': 'Який елемент позначають символом Ca?', 'answers': ['Карбон', 'Кальцій', 'Купрум', 'Кадмій'], 'correct': 1, 'time': 30}, {'question': 'Впиши назву елемента, символ якого O.', 'answers': ['Оксиген'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['оксиген', 'кисень'], 'time': 40}, {'question': 'Впиши символ Нітрогену.', 'answers': ['N'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['n'], 'time': 40}, {'question': 'Який символ має Силіцій?', 'answers': ['S', 'Si', 'Sc', 'Sr'], 'correct': 1, 'time': 30}, {'question': 'Впиши назву елемента із символом Cl.', 'answers': ['Хлор'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['хлор'], 'time': 40}, {'question': 'Який елемент має символ Pb?', 'answers': ['Платина', 'Фосфор', 'Плюмбум (свинець)', 'Полоній'], 'correct': 2, 'time': 30}, {'question': 'Впиши символ Калію.', 'answers': ['K'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['k'], 'time': 40}, {'question': 'Який елемент позначають символом Li?', 'answers': ['Літій', 'Лантан', 'Лютецій', 'Лоуренсій'], 'correct': 0, 'time': 30}, {'question': 'Впиши назву елемента із символом Ne.', 'answers': ['Неон'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['неон'], 'time': 40}, {'question': 'Який символ має Флуор?', 'answers': ['Fl', 'F', 'Fe', 'Fr'], 'correct': 1, 'time': 30}, {'question': 'Впиши символ Алюмінію.', 'answers': ['Al'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['al'], 'time': 40}, {'question': 'Який елемент має символ Mn?', 'answers': ['Магній', 'Манган', 'Молібден', 'Меркурій'], 'correct': 1, 'time': 30}, {'question': 'Впиши назву елемента, який позначають символом H.', 'answers': ['Гідроген'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['гідроген', 'водень'], 'time': 40}, {'question': 'Який символ має Магній?', 'answers': ['Ma', 'Mn', 'Ag', 'Mg'], 'correct': 3, 'time': 30, 'image': 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80'}, {'question': 'Який елемент має символ Br?', 'answers': ['Барій', 'Берилій', 'Бром', 'Бор'], 'correct': 2, 'time': 30}, {'question': 'Який символ має Йод?', 'answers': ['Io', 'J', 'Ir', 'I'], 'correct': 3, 'time': 30}, {'question': 'Який елемент позначають символом Sn?', 'answers': ['Сульфур', 'Силіцій', 'Станум (олово)', 'Натрій'], 'correct': 2, 'time': 30}, {'question': 'Який символ має Берилій?', 'answers': ['Ba', 'B', 'Br', 'Be'], 'correct': 3, 'time': 30}, {'question': 'Який символ має Кобальт?', 'answers': ['Ca', 'Cu', 'Co', 'C'], 'correct': 2, 'time': 30}, {'question': 'Який елемент позначають символом Cr?', 'answers': ['Карбон', 'Криптон', 'Хром', 'Кальцій'], 'correct': 2, 'time': 30, 'image': 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80'}, {'question': 'Який символ має Аргон?', 'answers': ['Au', 'A', 'Ar', 'Ag'], 'correct': 2, 'time': 30}, {'question': 'Який елемент позначають символом Ba?', 'answers': ['Бор', 'Берилій', 'Барій', 'Бром'], 'correct': 2, 'time': 30}, {'question': 'Який символ має Платина?', 'answers': ['Pa', 'P', 'Pb', 'Pt'], 'correct': 3, 'time': 30}, {'question': 'Хто запропонував модель атома з ядром?', 'answers': ['Лавуазьє', 'Менделєєв', 'Дальтон', 'Резерфорд'], 'correct': 3, 'time': 30, 'image': 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80'}, {'question': 'Що означає порядковий номер елемента?', 'answers': ['Кількість періодів', 'Число нейтронів', 'Масу молекули', 'Число протонів у ядрі'], 'correct': 3, 'time': 30}, {'question': 'Де в таблиці розташовані лужні метали?', 'answers': ['У середині таблиці', 'У 18-й групі', 'У верхньому рядку', 'У 1-й групі (крім Гідрогену)'], 'correct': 3, 'time': 30}, {'question': 'Як називається позначення одного елемента з однієї або двох літер?', 'answers': ['Хімічний символ', 'Суміш', 'Реакція', 'Період'], 'correct': 0, 'time': 30}, {'question': 'Впиши назву елемента, символ якого K.', 'answers': ['Калій'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['калій'], 'time': 40}, {'question': 'Впиши символ елемента Сульфур.', 'answers': ['S'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['s'], 'time': 40}, {'question': 'Впиши назву елемента, символ якого Ca.', 'answers': ['Кальцій'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['кальцій'], 'time': 40}, {'question': 'Впиши символ елемента Ферум.', 'answers': ['Fe'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['fe'], 'time': 40}, {'question': 'Впиши назву елемента із символом P.', 'answers': ['Фосфор'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['фосфор'], 'time': 40}, {'question': 'Впиши символ елемента Гелій.', 'answers': ['He'], 'correct': 0, 'inputAnswer': True, 'acceptedAnswers': ['he'], 'time': 40}]})

def load_quizzes():
    if QUIZZES_FILE.exists():
        with open(QUIZZES_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def save_quizzes(quizzes):
    with open(QUIZZES_FILE, "w", encoding="utf-8") as f:
        json.dump(quizzes, f, ensure_ascii=False, indent=2)


games = {}
custom_quizzes = load_quizzes()


def generate_pin():
    while True:
        pin = str(random.randint(100000, 999999))
        if pin not in games:
            return pin


def get_all_quizzes():
    result = list(SAMPLE_QUIZZES)
    for qid, quiz in custom_quizzes.items():
        result.append({"id": qid, **quiz})
    return result


def get_quiz(quiz_id):
    for q in SAMPLE_QUIZZES:
        if q["id"] == quiz_id:
            return q
    if quiz_id in custom_quizzes:
        return {"id": quiz_id, **custom_quizzes[quiz_id]}
    return None


def calc_points(time_left, total_time, streak):
    if total_time <= 0:
        return 500
    ratio = time_left / total_time
    base = round(1000 * (1 - (1 - ratio) / 2))
    bonus = min(streak, 5) * 100 if streak > 1 else 0
    return base + bonus


def mode_time(mode, base_time, q_index=0):
    if mode == "sudden":
        return 5
    if mode == "marathon":
        return max(base_time, 60)
    if mode == "steady":
        return max(base_time, 40)
    if mode == "blitz":
        return max(5, min(base_time, 7))
    if mode == "hardcore":
        return max(5, min(base_time, 10))
    if mode == "zen":
        return max(base_time, 60)
    if mode == "chaos":
        return random.randint(5, 30)
    if mode == "escalation":
        return max(5, base_time - 3 * q_index)
    return base_time


def mode_points(mode, time_left, total_time, streak, q_index=0):
    if mode == "zen":
        return 1000
    base = calc_points(time_left, total_time, streak)
    if mode == "double":
        return base * 2
    if mode in ("combo", "streak"):
        return base + max(0, streak - 1) * (350 if mode == "streak" else 250)
    if mode == "escalation":
        return round(base * (1 + 0.5 * q_index))
    return base


def active_players(game):
    players = list(game["players"].values())
    if game["mode"] in ELIMINATION_MODES:
        players = [p for p in players if p["alive"]]
    if game["mode"] == "freeze":
        players = [p for p in players if not p.get("frozen")]
    return players


def build_standings(game):
    players = [
        {"nickname": p["nickname"], "score": p["score"], "streak": p.get("streak", 0), "team": p["team"], "alive": p["alive"]}
        for p in game["players"].values()
    ]
    if game["mode"] in ELIMINATION_MODES:
        players.sort(key=lambda x: (x["alive"], x["score"]), reverse=True)
    else:
        players.sort(key=lambda x: x["score"], reverse=True)

    teams = None
    if game["mode"] in ("team", "flag"):
        agg = {}
        for p in game["players"].values():
            t = p["team"]
            if t is None:
                continue
            if t not in agg:
                agg[t] = {"index": t, "name": TEAM_NAMES[t], "color": TEAM_COLORS[t], "score": 0, "members": []}
            agg[t]["score"] += p["score"]
            agg[t]["members"].append(p["nickname"])
        teams = sorted(agg.values(), key=lambda x: x["score"], reverse=True)
    return players, teams


async def broadcast(game, message, exclude=None):
    targets = []
    if game["host"] and game["host"] is not exclude:
        targets.append(game["host"])
    for p in game["players"].values():
        if p["ws"] is not exclude and not p["ws"].closed:
            targets.append(p["ws"])
    for ws in targets:
        try:
            await ws.send_json(message)
        except Exception:
            pass


async def send_to_players(game, message):
    for p in game["players"].values():
        if not p["ws"].closed:
            try:
                await p["ws"].send_json(message)
            except Exception:
                pass


async def send_to_host(game, message):
    if game["host"] and not game["host"].closed:
        try:
            await game["host"].send_json(message)
        except Exception:
            pass


def correct_indices(question):
    """One correct index or a list of them — a question may have several right answers."""
    raw = question.get("correct")
    values = raw if isinstance(raw, (list, tuple)) else [raw]
    idx = {int(v) for v in values if isinstance(v, int) or (isinstance(v, str) and v.isdigit())}
    idx = {i for i in idx if 0 <= i < len(question.get("answers") or [])}
    return idx or {0}


async def end_question(game):
    if game["state"] != "question":
        return
    game["state"] = "results"
    q = game["quiz"]["questions"][game["q_index"]]
    total_time = game.get("question_time") or mode_time(game["mode"], q["time"], game["q_index"])
    flag = game["mode"] == "flag"
    corrects = set(game.get("corrects_presented") or correct_indices(q))
    correct = min(corrects)
    num_options = len(game["flag_options"]) if flag else len(q["answers"])

    distribution = [0] * num_options
    results = []

    for pid, p in game["players"].items():
        ans = p.get("current_answer")
        answered = ans is not None
        if answered:
            if not q.get("inputAnswer"):
                for chosen in (ans if isinstance(ans, list) else [ans]):
                    if isinstance(chosen, int) and 0 <= chosen < len(distribution):
                        distribution[chosen] += 1
        is_typed = bool(q.get("inputAnswer"))
        is_correct = answered and (bool(p.get("typed_correct")) if is_typed else (True if game["mode"] == "poll" else (set(ans) == corrects if isinstance(ans, list) else (ans not in corrects if game["mode"] == "reverse" else ans in corrects))))
        if is_correct:
            p["streak"] = p.get("streak", 0) + 1
            time_left = max(0, total_time - (p["answer_time"] - game["question_start"]))
            points = 0 if game["mode"] == "poll" else mode_points(game["mode"], time_left, total_time, p["streak"], game["q_index"])
            if game["mode"] == "lucky":
                points *= game.get("lucky_mult", 1)
        else:
            p["streak"] = 0
            points = -500 if (game["mode"] == "penalty" and answered) else 0
        p["score"] += points
        p["last_correct"] = is_correct
        p["last_points"] = points
        p["last_answer"] = ans

        if game["mode"] == "freeze" and answered and not is_correct:
            p["frozen_next"] = True

        eliminated = False
        if game["mode"] in ELIMINATION_MODES and p["alive"] and not is_correct:
            p["alive"] = False
            eliminated = True

        results.append({
            "nickname": p["nickname"],
            "correct": is_correct,
            "points": points,
            "totalScore": p["score"],
            "answer": ans,
            "typedAnswer": p.get("typed_answer") if q.get("inputAnswer") else None,
            "correctAnswer": (q.get("acceptedAnswers") or [""])[0] if q.get("inputAnswer") else None,
            "streak": p["streak"],
            "team": p["team"],
            "alive": p["alive"],
            "eliminated": eliminated,
        })

    if game["mode"] in ELIMINATION_MODES:
        results.sort(key=lambda r: (r["alive"], r["totalScore"]), reverse=True)
    else:
        results.sort(key=lambda r: r["totalScore"], reverse=True)
    for i, r in enumerate(results):
        r["rank"] = i + 1

    alive_count = sum(1 for p in game["players"].values() if p["alive"])
    game["survival_over"] = game["mode"] in ELIMINATION_MODES and alive_count <= 1

    captured_team = None
    flag_winner = None
    if flag:
        fastest = None
        for p in game["players"].values():
            if p.get("current_answer") in corrects and p["team"] is not None:
                if fastest is None or p["answer_time"] < fastest["answer_time"]:
                    fastest = p
        if fastest is not None:
            captured_team = fastest["team"]
            game["flag_pos"][captured_team] += 1
            if game["flag_pos"][captured_team] >= FLAG_GOAL:
                flag_winner = captured_team
                game["flag_winner"] = captured_team

    await send_to_host(game, {
        "type": "question_results",
        "correctIndex": correct,
        "correctIndices": sorted(corrects),
        "distribution": distribution,
        "results": results,
        "questionIndex": game["q_index"],
        "totalQuestions": len(game["quiz"]["questions"]),
        "mode": game["mode"],
        "aliveCount": alive_count,
        "survivalOver": game["survival_over"],
        "flagPos": game["flag_pos"] if flag else None,
        "capturedTeam": captured_team,
        "flagWinner": flag_winner,
        "answers": [q["answers"][i] for i in game["flag_options"]] if flag else None,
        "inputAnswer": bool(q.get("inputAnswer")),
        "correctAnswer": (q.get("acceptedAnswers") or [""])[0] if q.get("inputAnswer") else None,
    })

    for pid, p in game["players"].items():
        if not p["ws"].closed:
            try:
                await p["ws"].send_json({
                    "type": "answer_result",
                    "correct": p["last_correct"],
                    "points": p["last_points"],
                    "totalScore": p["score"],
                    "rank": next(r["rank"] for r in results if r["nickname"] == p["nickname"]),
                    "streak": p["streak"],
                    "correctIndex": correct,
                    "correctIndices": sorted(corrects),
                    "yourAnswer": p["last_answer"],
                    "typedAnswer": p.get("typed_answer") if q.get("inputAnswer") else None,
                    "correctAnswer": (q.get("acceptedAnswers") or [""])[0] if q.get("inputAnswer") else None,
                    "team": p["team"],
                    "alive": p["alive"],
                    "eliminated": next(r["eliminated"] for r in results if r["nickname"] == p["nickname"]),
                    "mode": game["mode"],
                    "flagPos": game["flag_pos"] if flag else None,
                    "capturedTeam": captured_team,
                    "flagWinner": flag_winner,
                })
            except Exception:
                pass

    if game.get("question_timer"):
        game["question_timer"].cancel()
        game["question_timer"] = None


async def send_podium(game):
    game["state"] = "podium"
    players, teams = build_standings(game)
    payload = {"players": players, "teams": teams, "mode": game["mode"]}
    if game["mode"] == "flag":
        if game.get("flag_winner") is None:
            pos = game["flag_pos"]
            best = max(pos)
            candidates = [t for t in range(len(pos)) if pos[t] == best]
            if len(candidates) == 1:
                game["flag_winner"] = candidates[0]
            else:
                scores = [0] * len(pos)
                for p in game["players"].values():
                    if p["team"] is not None:
                        scores[p["team"]] += p["score"]
                game["flag_winner"] = max(candidates, key=lambda t: scores[t])
        payload["flagWinner"] = game["flag_winner"]
        payload["flagPos"] = game["flag_pos"]
    await send_to_host(game, {"type": "podium", **payload})
    await send_to_players(game, {"type": "game_over", **payload})


async def question_timer_task(game, duration):
    try:
        for remaining in range(duration, 0, -1):
            await broadcast(game, {"type": "tick", "remaining": remaining})
            await asyncio.sleep(1)
        await end_question(game)
    except asyncio.CancelledError:
        pass


async def handle_websocket(request):
    ws = web.WebSocketResponse()
    await ws.prepare(request)

    client_role = None
    client_pin = None
    client_pid = None

    try:
        async for msg in ws:
            if msg.type != web.WSMsgType.TEXT:
                continue
            try:
                data = json.loads(msg.data)
            except json.JSONDecodeError:
                continue

            mtype = data.get("type")

            if mtype == "host_create":
                quiz_id = data.get("quizId", "sample-general")
                mode = data.get("mode", "classic")
                if mode not in MODES:
                    mode = "classic"
                quiz = get_quiz(quiz_id)
                if not quiz:
                    await ws.send_json({"type": "error", "message": "Quiz not found"})
                    continue
                # Optional host question subset: manual selection takes priority, otherwise random count.
                indices = data.get("questionIndices") or []
                count = data.get("randomQuestionCount") or 0
                original_questions = list(quiz.get("questions", []))
                if indices:
                    valid = sorted(set(i for i in indices if isinstance(i, int) and 0 <= i < len(original_questions)))
                    if valid: quiz = dict(quiz); quiz["questions"] = [original_questions[i] for i in valid]
                elif isinstance(count, int) and count > 0 and count < len(original_questions):
                    import random
                    quiz = dict(quiz); quiz["questions"] = random.sample(original_questions, count)
                pin = generate_pin()
                games[pin] = {
                    "pin": pin,
                    "host": ws,
                    "quiz": quiz,
                    "mode": mode,
                    "players": {},
                    "state": "lobby",
                    "q_index": -1,
                    "question_start": 0,
                    "question_time": 0,
                    "lucky_mult": 1,
                    "question_timer": None,
                    "survival_over": False,
                    "team_count": 0,
                    "flag_pos": [0, 0],
                    "flag_options": None,
                    "flag_winner": None,
                }
                client_role = "host"
                client_pin = pin
                await ws.send_json({
                    "type": "game_created",
                    "pin": pin,
                    "quiz": quiz,
                    "mode": mode,
                    "lanIp": get_lan_ip(),
                    "ips": get_lan_ips(),
                    "port": SERVER_PORT,
                })

            elif mtype == "join":
                pin = data.get("pin", "").strip()
                nickname = data.get("nickname", "").strip()[:20]
                if not pin or not nickname:
                    await ws.send_json({"type": "error", "message": "Введіть PIN та нікнейм"})
                    continue
                if pin not in games:
                    await ws.send_json({"type": "error", "message": "Гру не знайдено. Перевір PIN."})
                    continue
                game = games[pin]
                if game["state"] != "lobby":
                    await ws.send_json({"type": "error", "message": "Гра вже почалася. Зачекай наступну."})
                    continue
                existing = [p["nickname"].lower() for p in game["players"].values()]
                if nickname.lower() in existing:
                    await ws.send_json({"type": "error", "message": "Нікнейм вже зайнятий. Обери інший."})
                    continue
                pid = str(uuid.uuid4())[:8]
                game["players"][pid] = {
                    "ws": ws,
                    "nickname": nickname,
                    "score": 0,
                    "streak": 0,
                    "current_answer": None,
                    "answer_time": 0,
                    "last_correct": False,
                    "last_points": 0,
                    "last_answer": None,
                    "typed_answer": None,
                    "typed_correct": False,
                    "alive": True,
                    "team": None,
                    "frozen": False,
                    "frozen_next": False,
                }
                client_role = "player"
                client_pin = pin
                client_pid = pid
                player_list = [{"id": pid, "nickname": p["nickname"], "score": p["score"], "streak": p.get("streak", 0)} for pid, p in game["players"].items()]
                await ws.send_json({
                    "type": "joined",
                    "nickname": nickname,
                    "players": player_list,
                    "quizTitle": game["quiz"]["title"],
                    "mode": game["mode"],
                })
                await send_to_host(game, {"type": "player_joined", "players": player_list})
                await send_to_players(game, {"type": "player_joined", "players": player_list})

            elif mtype == "kick_player" and client_role in ("host", "player"):
                game = games.get(client_pin)
                if not game:
                    continue
                target = data.get("playerId")
                p = game["players"].get(target)
                if not p:
                    continue
                kicked_ws = p["ws"]
                kicked_nick = p["nickname"]
                del game["players"][target]
                try:
                    await kicked_ws.send_json({"type": "kicked", "message": "Хост видалив тебе з гри."})
                    await kicked_ws.close()
                except Exception:
                    pass
                player_list = [{"id": pid, "nickname": pl["nickname"], "score": pl["score"], "streak": pl.get("streak", 0)} for pid, pl in game["players"].items()]
                await send_to_host(game, {"type": "player_kicked", "playerId": target, "nickname": kicked_nick, "players": player_list})

            elif mtype == "start_game" and client_role == "host":
                game = games.get(client_pin)
                if not game or game["state"] != "lobby":
                    continue
                if not game["players"]:
                    await ws.send_json({"type": "error", "message": "Немає гравців. Зачекайте поки хтось приєднається."})
                    continue
                if game["mode"] == "flag" and len(game["players"]) < 2:
                    await ws.send_json({"type": "error", "message": "Для «Захопи прапор» потрібно щонайменше 2 гравці — по одному в кожній команді."})
                    continue
                if game["mode"] in ("team", "flag"):
                    if game["mode"] == "flag":
                        game["team_count"] = 2
                    else:
                        n = len(game["players"])
                        game["team_count"] = min(4, max(2, (n + 1) // 2))
                    for i, p in enumerate(game["players"].values()):
                        p["team"] = i % game["team_count"]
                game["state"] = "question"
                game["q_index"] = 0
                await start_question(game)

            elif mtype == "answer" and client_role == "player":
                game = games.get(client_pin)
                if not game or game["state"] != "question":
                    continue
                p = game["players"].get(client_pid)
                if not p or p["current_answer"] is not None:
                    continue
                if game["mode"] in ELIMINATION_MODES and not p["alive"]:
                    continue
                if game["mode"] == "freeze" and p.get("frozen"):
                    continue
                q = game["quiz"]["questions"][game["q_index"]]
                if q.get("inputAnswer"):
                    typed = " ".join(str(data.get("answerText") or "").split()).casefold()
                    if not typed:
                        continue
                    accepted = q.get("acceptedAnswers") or []
                    p["typed_answer"] = " ".join(str(data.get("answerText") or "").split())
                    p["typed_correct"] = typed in {" ".join(str(value).split()).casefold() for value in accepted}
                    ans = p["typed_answer"]
                elif game["mode"] == "type":
                    typed = str(data.get("answerText") or "").strip().casefold()
                    if not typed:
                        continue
                    right = correct_indices(q)
                    accepted = q.get("acceptedAnswers") or q.get("answers") or []
                    matches = [i for i, value in enumerate(accepted) if str(value).strip().casefold() == typed]
                    ans = next((i for i in matches if i in right), (next((i for i in range(len(q.get("answers") or [])) if i not in right), 1)))
                elif q.get("multiSelect"):
                    ans = data.get("answerIndices")
                    valid_range = range(len(q.get("answers") or []))
                    if not isinstance(ans, list) or not ans or any(not isinstance(i, int) or i not in valid_range for i in ans) or len(set(ans)) != len(ans):
                        continue
                    ans = sorted(ans)
                else:
                    ans = data.get("answerIndex")
                valid_range = range(len(game["flag_options"])) if game["mode"] == "flag" and game.get("flag_options") else range(4)
                if isinstance(ans, list):
                    if not q.get("multiSelect"):
                        continue
                elif not q.get("inputAnswer") and (not isinstance(ans, int) or ans not in valid_range):
                    continue
                p["current_answer"] = ans
                p["answer_time"] = time.time()
                active = active_players(game)
                answered_count = sum(1 for pl in active if pl["current_answer"] is not None)
                total = len(active)
                await send_to_host(game, {
                    "type": "answer_count",
                    "answered": answered_count,
                    "total": total,
                })
                await ws.send_json({"type": "answer_received", "answerIndex": ans})
                if total > 0 and answered_count >= total:
                    if game.get("question_timer"):
                        game["question_timer"].cancel()
                        game["question_timer"] = None
                    await end_question(game)

            elif mtype == "admin_edit_question" and client_role in ("host", "player"):
                game = games.get(client_pin)
                if not game or game.get("state") != "question":
                    continue
                q = game["quiz"]["questions"][game["q_index"]]
                question_text = str(data.get("question", q.get("question", ""))).strip()[:200]
                answers = data.get("answers", q.get("answers", []))
                try:
                    answers = [str(a).strip()[:100] for a in answers][:4]
                except Exception:
                    continue
                if not question_text or len(answers) < 2 or any(not a for a in answers):
                    await ws.send_json({"type": "error", "message": "Потрібні текст питання та щонайменше 2 непорожні відповіді."})
                    continue
                raw_correct = data.get("correct", [0])
                try:
                    correct = sorted({int(x) for x in raw_correct if 0 <= int(x) < len(answers)})
                except Exception:
                    correct = [0]
                if not correct:
                    correct = [0]
                q["question"] = question_text
                q["answers"] = answers
                q["correct"] = correct[0] if len(correct) == 1 else correct
                game["corrects_presented"] = set(correct)
                remaining = max(5, min(240, int(data.get("remaining", 20))))
                game["question_time"] = remaining
                game["question_start"] = time.time()
                for pl in game["players"].values():
                    pl["current_answer"] = None
                    pl["answer_time"] = 0
                if game.get("question_timer"):
                    game["question_timer"].cancel()
                game["question_timer"] = asyncio.create_task(question_timer_task(game, remaining))
                update = {"type": "question_live_update", "questionIndex": game["q_index"], "totalQuestions": len(game["quiz"]["questions"]), "question": question_text, "answers": answers, "correct": min(correct), "correctIndices": correct, "time": remaining, "timeRemaining": remaining, "image": q.get("image"), "answerImages": q.get("answerImages") or [None] * len(answers), "inputAnswer": bool(q.get("inputAnswer")), "multiSelect": isinstance(q.get("correct"), list), "mode": game["mode"]}
                await send_to_host(game, update)
                await send_to_players(game, update)
                await send_to_host(game, {"type": "answer_count", "answered": 0, "total": len(active_players(game))})

            elif mtype == "admin_set_timer" and client_role in ("host", "player"):
                game = games.get(client_pin)
                if not game or game.get("state") != "question":
                    continue
                try:
                    remaining = max(1, min(240, int(data.get("remaining", 20))))
                except (TypeError, ValueError):
                    continue
                if game.get("question_timer"):
                    game["question_timer"].cancel()
                game["question_time"] = remaining
                game["question_start"] = time.time()
                game["question_timer"] = asyncio.create_task(question_timer_task(game, remaining))
                await broadcast(game, {"type": "tick", "remaining": remaining, "total": remaining})

            elif mtype == "admin_screamer" and client_role in ("host", "player"):
                game = games.get(client_pin)
                if game:
                    await broadcast(game, {"type": "screamer"})

            elif mtype == "admin_score" and client_role in ("host", "player"):
                game = games.get(client_pin)
                if not game:
                    continue
                target = str(data.get("playerId", ""))
                player = game["players"].get(target)
                try:
                    delta = max(-100000, min(100000, int(data.get("delta", 0))))
                except (TypeError, ValueError):
                    continue
                if player and delta:
                    player["score"] += delta
                    update = {"type": "admin_scores", "players": [{"id": pid, "nickname": pl["nickname"], "score": pl["score"], "streak": pl.get("streak", 0)} for pid, pl in game["players"].items()]}
                    await send_to_host(game, update)
                    await send_to_players(game, update)

            elif mtype == "admin_set_streak" and client_role in ("host", "player"):
                game = games.get(client_pin)
                if not game:
                    continue
                target = str(data.get("playerId", ""))
                player = game["players"].get(target)
                try:
                    new_streak = max(0, min(1000000, int(data.get("streak", 0))))
                except (TypeError, ValueError):
                    continue
                if player:
                    player["streak"] = new_streak
                    update = {"type": "admin_streaks", "players": [{"id": pid, "nickname": pl["nickname"], "score": pl["score"], "streak": pl.get("streak", 0)} for pid, pl in game["players"].items()]}
                    await send_to_host(game, update)
                    await send_to_players(game, update)

            elif mtype == "admin_rename" and client_role in ("host", "player"):
                game = games.get(client_pin)
                if not game:
                    continue
                target = str(data.get("playerId", ""))
                player = game["players"].get(target)
                nickname = str(data.get("nickname", "")).strip()[:24]
                if player and nickname:
                    player["nickname"] = nickname
                    player_list = [{"id": pid, "nickname": pl["nickname"], "score": pl["score"], "streak": pl.get("streak", 0)} for pid, pl in game["players"].items()]
                    await send_to_host(game, {"type": "admin_renamed", "players": player_list})
                    await send_to_players(game, {"type": "admin_renamed", "players": player_list})
                    try:
                        await player["ws"].send_json({"type": "nickname_updated", "nickname": nickname})
                    except Exception:
                        pass

            elif mtype == "skip_question" and client_role == "host":
                game = games.get(client_pin)
                if not game or game["state"] != "question":
                    continue
                if game.get("question_timer"):
                    game["question_timer"].cancel()
                    game["question_timer"] = None
                await end_question(game)

            elif mtype == "next" and client_role == "host":
                game = games.get(client_pin)
                if not game:
                    continue
                if game["state"] == "results":
                    if game.get("survival_over"):
                        await send_podium(game)
                        continue
                    if game["mode"] == "flag":
                        if game.get("flag_winner") is not None:
                            await send_podium(game)
                            continue
                        game["q_index"] += 1
                        if game["q_index"] >= len(game["quiz"]["questions"]):
                            await send_podium(game)
                            continue
                        game["state"] = "question"
                        await start_question(game)
                        continue
                    game["state"] = "leaderboard"
                    players, teams = build_standings(game)
                    payload = {
                        "players": players,
                        "teams": teams,
                        "mode": game["mode"],
                        "questionIndex": game["q_index"],
                        "totalQuestions": len(game["quiz"]["questions"]),
                    }
                    await send_to_host(game, {"type": "leaderboard", **payload})
                    await send_to_players(game, {"type": "leaderboard", **payload})
                elif game["state"] == "leaderboard":
                    game["q_index"] += 1
                    if game["q_index"] >= len(game["quiz"]["questions"]):
                        await send_podium(game)
                    else:
                        game["state"] = "question"
                        await start_question(game)

            elif mtype == "end_game" and client_role == "host":
                game = games.get(client_pin)
                if game:
                    await broadcast(game, {"type": "game_ended"})
                    if game.get("question_timer"):
                        game["question_timer"].cancel()
                    del games[client_pin]

            elif mtype == "get_quizzes":
                await ws.send_json({"type": "quizzes", "quizzes": get_all_quizzes()})

            elif mtype == "save_quiz":
                quiz_data = data.get("quiz", {})
                if not quiz_data.get("title") or not quiz_data.get("questions"):
                    await ws.send_json({"type": "error", "message": "Заповніть назву та додайте питання"})
                    continue
                qid = quiz_data.get("id") or f"custom-{uuid.uuid4().hex[:8]}"
                quiz_data["id"] = qid
                custom_quizzes[qid] = {
                    "title": quiz_data["title"],
                    "description": quiz_data.get("description", ""),
                    "questions": quiz_data["questions"],
                }
                save_quizzes(custom_quizzes)
                await ws.send_json({"type": "quiz_saved", "quizId": qid})

            elif mtype == "delete_quiz":
                qid = data.get("quizId", "")
                if qid in custom_quizzes:
                    del custom_quizzes[qid]
                    save_quizzes(custom_quizzes)
                    await ws.send_json({"type": "quiz_deleted", "quizId": qid})

    except Exception as e:
        print(f"WebSocket error: {e}")
    finally:
        if client_role == "host" and client_pin and client_pin in games:
            game = games[client_pin]
            await send_to_players(game, {"type": "host_disconnected"})
            if game.get("question_timer"):
                game["question_timer"].cancel()
            del games[client_pin]
        elif client_role == "player" and client_pin and client_pin in games:
            game = games[client_pin]
            if client_pid in game["players"]:
                del game["players"][client_pid]
                player_list = [{"id": pid, "nickname": p["nickname"], "score": p["score"], "streak": p.get("streak", 0)} for pid, p in game["players"].items()]
                await send_to_host(game, {"type": "player_left", "players": player_list})
                await send_to_players(game, {"type": "player_left", "players": player_list})
        await ws.close()

    return ws


async def start_question(game):
    q = game["quiz"]["questions"][game["q_index"]]
    game["question_start"] = time.time()
    effective_time = mode_time(game["mode"], q["time"], game["q_index"])
    game["question_time"] = effective_time
    game["lucky_mult"] = random.choice([1, 1, 2, 2, 3]) if game["mode"] == "lucky" else 1
    for p in game["players"].values():
        p["current_answer"] = None
        p["answer_time"] = 0
        p["last_answer"] = None
        p["typed_answer"] = None
        p["typed_correct"] = False
        p["frozen"] = p.get("frozen_next", False)
        p["frozen_next"] = False

    image = q.get("image")
    answer_images = q.get("answerImages") or [None, None, None, None]

    flag = game["mode"] == "flag"
    if flag:
        # The team race needs exactly one right answer on the board, so one of the
        # correct options is kept and the others are replaced by distractors.
        right = correct_indices(q)
        pick = random.choice(sorted(right))
        distractors = [i for i in range(len(q["answers"])) if i not in right]
        random.shuffle(distractors)
        options = [pick] + distractors[:2]
        random.shuffle(options)
        game["flag_options"] = options
        answers = [q["answers"][i] for i in options]
        a_images = [answer_images[i] if i < len(answer_images) else None for i in options]
        presented = {options.index(pick)}
    else:
        answers = q["answers"]
        a_images = answer_images
        presented = correct_indices(q)
    if game["mode"] == "poll":
        presented = set(range(len(answers)))
    elif game["mode"] == "puzzle":
        presented = {0}
    game["corrects_presented"] = presented
    correct_presented = min(presented)

    # Live admin-only answer panel data: update for host and every player on each new question.
    admin_question = {
        "type": "admin_question_update",
        "questionIndex": game["q_index"],
        "totalQuestions": len(game["quiz"]["questions"]),
        "question": q["question"],
        "answers": answers,
        "correctIndices": sorted(presented),
        "mode": game["mode"],
        "image": image,
        "answerImages": a_images,
        "inputAnswer": bool(q.get("inputAnswer")),
        "acceptedAnswers": q.get("acceptedAnswers") or [],
        "multiSelect": isinstance(q.get("correct"), list),
        "time": effective_time,
    }
    await send_to_host(game, admin_question)
    await send_to_players(game, admin_question)

    await send_to_host(game, {
        "type": "question_start",
        "questionIndex": game["q_index"],
        "totalQuestions": len(game["quiz"]["questions"]),
        "question": q["question"],
        "answers": answers,
        "correct": correct_presented,
        "correctIndices": sorted(presented),
        "time": effective_time,
        "image": image,
        "answerImages": a_images,
        "inputAnswer": bool(q.get("inputAnswer")),
        "acceptedAnswers": q.get("acceptedAnswers") or [],
        "multiSelect": isinstance(q.get("correct"), list),
        "mode": game["mode"],
        "multiplier": game["lucky_mult"] if game["mode"] == "lucky" else None,
        "flagPos": game["flag_pos"] if flag else None,
        "flagGoal": FLAG_GOAL if flag else None,
    })

    blind = game["mode"] == "blind"
    for p in game["players"].values():
        if p["ws"].closed:
            continue
        try:
            await p["ws"].send_json({
                "type": "question_start",
                "questionIndex": game["q_index"],
                "totalQuestions": len(game["quiz"]["questions"]),
                "question": "" if blind else q["question"],
                "answers": [""] * len(answers) if blind else answers,
                "time": effective_time,
                "image": image,
                "answerImages": a_images,
                "inputAnswer": bool(q.get("inputAnswer")),
                "multiSelect": isinstance(q.get("correct"), list),
                "mode": game["mode"],
                "blind": blind,
                "team": p["team"],
                "alive": p["alive"],
                "frozen": p.get("frozen", False),
                "multiplier": game["lucky_mult"] if game["mode"] == "lucky" else None,
                "flagPos": game["flag_pos"] if flag else None,
                "flagGoal": FLAG_GOAL if flag else None,
            })
        except Exception:
            pass

    game["question_timer"] = asyncio.create_task(question_timer_task(game, effective_time))


async def upload(request):
    reader = await request.multipart()
    field = await reader.next()
    if field is None:
        return web.json_response({"error": "No file"}, status=400)
    content_type = field.headers.get("Content-Type", "")
    if content_type not in ALLOWED_UPLOAD_TYPES:
        return web.json_response(
            {"error": "Only PNG, JPEG, GIF, WEBP images or MP4, WEBM videos allowed"}, status=400
        )
    is_video = content_type in ALLOWED_VIDEO_TYPES
    limit = MAX_VIDEO_BYTES if is_video else MAX_UPLOAD_BYTES
    data = await field.read(decode=False)
    if len(data) > limit:
        msg = "Video too large (max 30 MB)" if is_video else "Image too large (max 5 MB)"
        return web.json_response({"error": msg}, status=400)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    name = uuid.uuid4().hex + ALLOWED_UPLOAD_TYPES[content_type]
    (UPLOAD_DIR / name).write_bytes(data)
    return web.json_response({"url": f"/uploads/{name}", "kind": "video" if is_video else "image"})


async def index(request):
    return web.FileResponse(PUBLIC_DIR / "index.html")


async def health(request):
    net = get_net_profile()
    resp = web.json_response({
        "status": "ok",
        "games": len(games),
        "lanIp": get_lan_ip(),
        "ips": get_lan_ips(),
        "port": SERVER_PORT,
        "netName": net["name"],
        "netCategory": net["category"],
    })
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Cache-Control"] = "no-store"
    return resp


_lan_cache = {"ip": None, "ts": 0.0}


def get_lan_ip(force=False):
    now = time.time()
    if not force and _lan_cache["ip"] and now - _lan_cache["ts"] < 3:
        return _lan_cache["ip"]
    found = None
    ip = None
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
        finally:
            s.close()
        if ip and not ip.startswith("127."):
            found = ip
    except Exception:
        pass
    if not found:
        try:
            ip = socket.gethostbyname(socket.gethostname())
            if ip and not ip.startswith("127."):
                found = ip
        except Exception:
            pass
    _lan_cache["ip"] = found or "127.0.0.1"
    _lan_cache["ts"] = now
    return _lan_cache["ip"]


def get_lan_ips():
    """All plausible LAN addresses, best guess first. A classroom PC often has
    several (Wi-Fi + hotspot + virtual adapters), and the wrong one breaks joins."""
    ips = []
    default = get_lan_ip()
    if default != "127.0.0.1":
        ips.append(default)
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if ip in ips or ip.startswith("127.") or ip.startswith("169.254."):
                continue
            ips.append(ip)
    except Exception:
        pass
    return ips[:4]


_net_profile = {"done": False, "name": None, "category": None}


def get_net_profile():
    """Windows marks the active network Public or Private, and on a Public network the
    firewall drops every phone connection. The host screen needs to say so out loud."""
    if _net_profile["done"]:
        return _net_profile
    _net_profile["done"] = True
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command",
             "(Get-NetConnectionProfile)[0] | ForEach-Object { $_.Name + '|' + $_.NetworkCategory }"],
            capture_output=True, text=True, timeout=8,
    candidates = []
    for m in (model_name, "gemini-3.8-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash-lite", "gemini-2.5-flash"):
        if m and m not in candidates:
            candidates.append(m)
    last_response = None
    for candidate in candidates:
        host = "generativelanguage" + chr(46) + "googleapis" + chr(46) + "com"
        url = f"https://{host}/v1beta/models/{candidate}:generateContent"
        cfg = {"thinkingConfig": {"thinkingLevel": "low"}} if "gemini-3" in candidate else {"thinkingConfig": {"thinkingBudget": 0}}
        response = requests.post(
            url,
            params={"key": api_key},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": cfg
            },
            timeout=25
        )
        last_response = response
        if response.status_code not in (404, 429, 503):
            return response, candidate
        import time
        time.sleep(1.5)
    return last_response, model_name

_TEMP_ACCESS_CODES = {}
_TEMP_CODE_MAX_TTL = 7 * 24 * 60 * 60


def _code_digest(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


async def receive_bot_access_code(request):
    """Accept a temporary PRO/admin code from the trusted Telegram bot."""
    expected_secret = os.environ.get("QB_BOT_API_SECRET", "")
    supplied_secret = request.headers.get("X-QB-BOT-SECRET", "")
    if not expected_secret:
        return web.json_response({"ok": False, "error": "QB_BOT_API_SECRET не налаштовано"}, status=503)
    if not supplied_secret or not hmac.compare_digest(supplied_secret, expected_secret):
        return web.json_response({"ok": False, "error": "Невірний секретний ключ бота"}, status=401)

    try:
        data = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "Некоректний JSON"}, status=400)

    code = str(data.get("code") or data.get("password") or "").strip()
    purpose = str(data.get("purpose") or "pro").lower().strip()
    if purpose not in {"pro", "admin"}:
        return web.json_response({"ok": False, "error": "purpose має бути pro або admin"}, status=400)
    if not code or len(code) > 256:
        return web.json_response({"ok": False, "error": "Код має містити від 1 до 256 символів"}, status=400)
    try:
        ttl = int(data.get("ttl_seconds", 3600))
    except (TypeError, ValueError):
        return web.json_response({"ok": False, "error": "ttl_seconds має бути цілим числом"}, status=400)
    if not 60 <= ttl <= _TEMP_CODE_MAX_TTL:
        return web.json_response({"ok": False, "error": "Термін дії має бути від 60 секунд до 7 днів"}, status=400)

    now = time.time()
    for digest, item in list(_TEMP_ACCESS_CODES.items()):
        if item["expires_at"] <= now:
            _TEMP_ACCESS_CODES.pop(digest, None)
    _TEMP_ACCESS_CODES[_code_digest(code)] = {"purpose": purpose, "expires_at": now + ttl}
    return web.json_response({"ok": True, "purpose": purpose, "expires_in": ttl})


async def verify_access(request):
    """Validate permanent environment passwords or one-time Telegram bot codes."""
    try:
        data = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "Некоректний запит"}, status=400)

    purpose = str(data.get("purpose") or "pro").lower().strip()
    supplied = str(data.get("password") or "")
    if purpose not in {"pro", "admin"}:
        return web.json_response({"ok": False, "error": "Невідомий тип доступу"}, status=400)
    if not supplied or len(supplied) > 256:
        return web.json_response({"ok": False, "error": "Введіть пароль доступу"}, status=400)

    digest = _code_digest(supplied)
    temporary = _TEMP_ACCESS_CODES.get(digest)
    if temporary:
        if temporary["expires_at"] <= time.time():
            _TEMP_ACCESS_CODES.pop(digest, None)
        elif temporary["purpose"] == purpose:
            _TEMP_ACCESS_CODES.pop(digest, None)
            return web.json_response({"ok": True, "temporary": True})
        else:
            return web.json_response({"ok": False, "error": "Цей код призначений для іншого типу доступу"}, status=401)

    # Optional permanent fallback for the project owner.
    env_name = "QB_ADMIN_PASSWORD" if purpose == "admin" else "QB_PRO_PASSWORD"
    expected = os.environ.get(env_name, "")
    if expected and hmac.compare_digest(supplied, expected):
        return web.json_response({"ok": True, "temporary": False})
    if not expected and not os.environ.get("QB_BOT_API_SECRET"):
        return web.json_response({"ok": False, "error": f"Налаштуй {env_name} або інтеграцію Telegram-бота"}, status=503)
    import time
    models_pool = []
    for m in (model_name, "gemini-3.8-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"):
        if m and m not in models_pool:
            models_pool.append(m)
    last_response = None
    for attempt in range(2):
        for candidate in models_pool:
            host = "generativelanguage" + chr(46) + "googleapis" + chr(46) + "com"
            url = f"https://{host}/v1beta/models/{candidate}:generateContent"
            cfg = {"thinkingConfig": {"thinkingLevel": "low"}} if "gemini-3" in candidate else ({"thinkingConfig": {"thinkingBudget": 0}} if "2.5" in candidate else {})
            response = requests.post(
                url,
                params={"key": api_key},
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": cfg
                },
                timeout=20
            )
            last_response = response
            if response.status_code not in (404, 429, 503):
                return response, candidate
            time.sleep(1.0)
    return last_response, model_name

            time.sleep(1.0)
    return last_response, model_name

            return response, candidate
    return last_response, model_name


async def generate_quiz(request):
    """PRO feature: generate a quiz via Gemini AI (gemini-3.8-flash by default; override with GEMINI_MODEL)."""
    try:
        data = await request.json()
    except Exception:
        return web.json_response({"error": "Некоректний запит"}, status=400)
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        return web.json_response(
            {"error": "GEMINI_API_KEY не налаштовано. Додайте змінну середовища GEMINI_API_KEY."},
            status=503,
        )
    topic = (data.get("topic") or "").strip()
    grade = (data.get("grade") or "").strip()
    try:
        count = max(1, min(30, int(data.get("count") or 10)))
    except (TypeError, ValueError):
        count = 10
    if not topic:
        return web.json_response({"error": "Вкажіть тему"}, status=400)
    prompt = (
        f"Створи квіз українською мовою на тему «{topic}» для класу {grade or 'будь-якого'}. "
        f"Згенеруй рівно {count} запитань з 4 варіантами відповідей кожне. "
        "Поверни лише JSON у форматі: "
        '{"title": "...", "description": "...", "questions": [{"question": "...", '
        '"answers": ["...","...","...","..."], "correct": 0, "time": 20}]}. '
        "Поле correct — індекс правильного варіанта від 0 до 3. Не додавай жодного тексту поза JSON."
    )
    try:
        model_name = os.environ.get("GEMINI_MODEL", "gemini-3.8-flash").strip()
        resp, used_model = gemini_generate(api_key, model_name, prompt)
        if resp.status_code != 200:
            return web.json_response({"error": f"Gemini API HTTP {resp.status_code}: " + (resp.text[:500] if resp.text else "no response details")}, status=502)
        result = resp.json()
        text = result["candidates"][0]["content"]["parts"][0]["text"]
        # Strip markdown code fences if the model wrapped the JSON.
        text = text.strip()
        if text.startswith("```json"):
            text = text[7:]
        elif text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()
        quiz = json.loads(text)
        if not isinstance(quiz.get("questions"), list) or not quiz["questions"]:
            return web.json_response({"error": "AI повернув некоректний формат"}, status=502)
        normalized_questions = []
        for q in quiz["questions"][:count]:
            if not isinstance(q, dict):
                continue
            answers = q.get("answers")
            if not isinstance(answers, list) or len(answers) != 4:
                continue
            try:
                correct = int(q.get("correct", 0))
            except (TypeError, ValueError):
                correct = 0
            if not 0 <= correct < 4:
                correct = 0
            order = list(range(4))
            random.shuffle(order)
            q = dict(q)
            q["answers"] = [str(answers[i]) for i in order]
            q["correct"] = order.index(correct)
            if isinstance(q.get("answerImages"), list):
                q["answerImages"] = [q["answerImages"][i] if i < len(q["answerImages"]) else None for i in order]
            try:
                q_time = int(q.get("time") or 20)
            except (TypeError, ValueError):
                q_time = 20
            q["time"] = max(5, min(120, q_time))
            normalized_questions.append(q)
        if not normalized_questions:
            return web.json_response({"error": "Gemini не повернув питань із чотирма варіантами відповідей"}, status=502)
        quiz["questions"] = normalized_questions
        qid = "custom-" + uuid.uuid4().hex[:8]
        custom_quizzes[qid] = {
            "title": quiz.get("title") or topic,
            "description": quiz.get("description") or f"Згенеровано ШІ на тему «{topic}»",
            "questions": quiz["questions"],
        }
        save_quizzes(custom_quizzes)
        return web.json_response({"quizId": qid, "title": custom_quizzes[qid]["title"], "questions": len(quiz["questions"])})
    except Exception as e:
        return web.json_response({"error": f"Не вдалося згенерувати квіз: {e}"}, status=500)




async def explain_answers(request):
    """PRO tutor: explain a player's mistakes in language suitable for their grade."""
    try:
        data = await request.json()
    except Exception:
        return web.json_response({"error": "Некоректний запит"}, status=400)
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        return web.json_response({"error": "GEMINI_API_KEY не налаштовано на сервері."}, status=503)
    grade = str(data.get("grade") or "").strip()[:40]
    mistakes = data.get("mistakes") or []
    if not grade:
        return web.json_response({"error": "Вкажи свій клас."}, status=400)
    if not isinstance(mistakes, list) or not mistakes:
        return web.json_response({"error": "Немає помилок для пояснення — чудова робота!"}, status=400)
    mistakes = mistakes[:30]
    safe_items = []
    for item in mistakes:
        if not isinstance(item, dict):
            continue
        safe_items.append({
            "question": str(item.get("question") or "")[:500],
            "yourAnswer": str(item.get("yourAnswer") or "Не відповів")[:300],
            "correctAnswer": str(item.get("correctAnswer") or "")[:300],
        })
    prompt = (
        f"Поясни учневі класу {grade} українською мовою його помилки у вікторині. "
        "Пояснюй просто, доброзичливо, короткими абзацами, без складних термінів. "
        "Для кожної помилки напиши, чому правильна відповідь правильна, і дай коротку підказку для запам'ятовування. "
        "Не вигадуй фактів; якщо даних недостатньо, чесно скажи про це.\n"
        + json.dumps(safe_items, ensure_ascii=False)
    )
    try:
        model_name = os.environ.get("GEMINI_MODEL", "gemini-3.8-flash").strip()
        resp, used_model = gemini_generate(api_key, model_name, prompt)
        if resp.status_code != 200:
            return web.json_response({"error": f"Gemini API HTTP {resp.status_code}: " + (resp.text[:500] if resp.text else "no response details")}, status=502)
        result = resp.json()
        answer = result["candidates"][0]["content"]["parts"][0]["text"].strip()
        return web.json_response({"explanation": answer})
    except Exception as exc:
        print(f"Gemini explain error: {exc}")
        return web.json_response({"error": "Не вдалося отримати пояснення від ШІ. Спробуй ще раз."}, status=502)


_lan_cache = {"ip": None, "ts": 0.0}


def get_lan_ip(force=False):
    now = time.time()
    if not force and _lan_cache["ip"] and now - _lan_cache["ts"] < 3:
        return _lan_cache["ip"]
    found = None
    ip = None
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
        finally:
            s.close()
        if ip and not ip.startswith("127."):
            found = ip
    except Exception:
        pass
    if not found:
        try:
            ip = socket.gethostbyname(socket.gethostname())
            if ip and not ip.startswith("127."):
                found = ip
        except Exception:
            pass
    _lan_cache["ip"] = found or "127.0.0.1"
    _lan_cache["ts"] = now
    return _lan_cache["ip"]


def get_lan_ips():
    """All plausible LAN addresses, best guess first. A classroom PC often has
    several (Wi-Fi + hotspot + virtual adapters), and the wrong one breaks joins."""
    ips = []
    default = get_lan_ip()
    if default != "127.0.0.1":
        ips.append(default)
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if ip in ips or ip.startswith("127.") or ip.startswith("169.254."):
                continue
            ips.append(ip)
    except Exception:
        pass
    return ips[:4]


_net_profile = {"done": False, "name": None, "category": None}


def get_net_profile():
    """Windows marks the active network Public or Private, and on a Public network the
    firewall drops every phone connection. The host screen needs to say so out loud."""
    if _net_profile["done"]:
        return _net_profile
    _net_profile["done"] = True
    if os.environ.get("RENDER") or os.name != "nt":
        return _net_profile
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command",
             "(Get-NetConnectionProfile)[0] | ForEach-Object { $_.Name + '|' + $_.NetworkCategory }"],
            capture_output=True, text=True, timeout=8,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        ).stdout.strip().splitlines()
        if out and "|" in out[-1]:
            name, category = out[-1].rsplit("|", 1)
            _net_profile["name"] = name.strip() or None
            _net_profile["category"] = category.strip() or None
    except Exception:
        pass
    return _net_profile


LAN_IP = get_lan_ip()
SERVER_PORT = int(os.environ.get("PORT", 8000))



def create_app():
    app = web.Application(client_max_size=MAX_VIDEO_BYTES + 1024 * 1024)
    app.router.add_get("/", index)
    app.router.add_get("/health", health)
    app.router.add_get("/ws", handle_websocket)
    app.router.add_post("/api/upload", upload)
    app.router.add_post("/api/generate-quiz", generate_quiz)
    app.router.add_post("/api/verify-access", verify_access)
    app.router.add_post("/api/bot/access-codes", receive_bot_access_code)
    app.router.add_post("/api/explain-answers", explain_answers)
    app.router.add_static("/", PUBLIC_DIR, show_index=True)
    return app


if __name__ == "__main__":
    app = create_app()
    port = SERVER_PORT
    print("=" * 60)
    print("  КвізБум! — сервер запущено")
    print(f"  Цей комп'ютер:   http://localhost:{port}")
    LAN = get_lan_ip()
    net = get_net_profile()
    print(f"  Телефони і ПК:   http://{LAN}:{port}")
    print(f"  Учні приєднуються: http://{LAN}:{port}/play.html")
    print(f"  Мережа: {net['name'] or 'невдома'} ({net['category'] or 'невідомо'})")
    if (net["category"] or "").lower() == "public":
        print("  !!! Мережа ПУБЛІЧНА — Windows блокує підключення телефонів.")
        print("  !!! Двачі клікни allow_firewall.bat (з'явиться вікно UAC — «Так»).")
    print("  ВАЖЛИВО: усі пристрої мають бути в ОДНІЙ WiFi-мережі.")
    print("  Якщо телефони не заходять — запусти allow_firewall.bat")
    print("  від імені адміністратора (ПКМ -> Run as administrator).")
    print("=" * 60)
    web.run_app(app, host="0.0.0.0", port=port, print=None)
