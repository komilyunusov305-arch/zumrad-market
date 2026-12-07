import asyncio
import os
import uuid
from decimal import Decimal, InvalidOperation

from aiogram import Bot, Dispatcher, F
from aiogram.filters import Command, CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import Message
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
STORE_ID = os.getenv("STORE_ID", "").strip()
ADMIN_IDS = {
    int(value.strip())
    for value in os.getenv("ADMIN_TELEGRAM_IDS", "").split(",")
    if value.strip().isdigit()
}

if not all([BOT_TOKEN, SUPABASE_URL, SUPABASE_KEY, STORE_ID, ADMIN_IDS]):
    raise RuntimeError(
        "Missing configuration. Check TELEGRAM_BOT_TOKEN, SUPABASE_URL, "
        "SUPABASE_SERVICE_ROLE_KEY, STORE_ID and ADMIN_TELEGRAM_IDS in .env"
    )

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
bot = Bot(BOT_TOKEN)
dp = Dispatcher()


class AddProduct(StatesGroup):
    name = State()
    category = State()
    quantity = State()
    unit = State()
    price = State()


def is_admin(message: Message) -> bool:
    return bool(message.from_user and message.from_user.id in ADMIN_IDS)


async def deny_unless_admin(message: Message) -> bool:
    if not is_admin(message):
        await message.answer("Kechirasiz, bu bot faqat ruxsat berilgan magazin adminlari uchun.")
        return False
    return True


def money(value: int) -> str:
    return f"{value:,}".replace(",", " ") + " so'm"


def is_duplicate_category_error(exc: Exception) -> bool:
    return getattr(exc, "code", None) == "23505"


def parse_category_id(value: str) -> str | None:
    try:
        return str(uuid.UUID(value))
    except ValueError:
        return None


@dp.message(CommandStart())
async def start(message: Message):
    if not await deny_unless_admin(message):
        return
    await message.answer(
        "Zumrad Market boshqaruv botiga xush kelibsiz!\n\n"
        "Buyruqlar:\n"
        "/add — mahsulot qo'shish\n"
        "/products — mahsulotlar ro'yxati\n"
        "/price ID — narxni o'zgartirish\n"
        "/stock ID — mavjudlikni o'zgartirish\n"
        "/categories — kategoriyalar ro'yxati\n"
        "/category_add NOMI — kategoriya qo'shish\n"
        "/category_rename ID YANGI NOM — kategoriyani nomlash\n"
        "/category_delete ID — xavfsiz o'chirishni boshlash\n"
        "/cancel — amalni bekor qilish"
    )


@dp.message(Command("cancel"))
async def cancel(message: Message, state: FSMContext):
    if not await deny_unless_admin(message):
        return
    await state.clear()
    await message.answer("Amal bekor qilindi.")


@dp.message(Command("add"))
async def add_start(message: Message, state: FSMContext):
    if not await deny_unless_admin(message):
        return
    await state.clear()
    await state.set_state(AddProduct.name)
    await message.answer("Mahsulot nomini yuboring. Masalan: Kungaboqar yog'i")


@dp.message(AddProduct.name)
async def add_name(message: Message, state: FSMContext):
    name = (message.text or "").strip()
    if len(name) < 2 or len(name) > 120:
        await message.answer("Nom 2–120 belgi oralig'ida bo'lsin. Qayta yuboring.")
        return
    await state.update_data(name=name)
    await state.set_state(AddProduct.category)
    await message.answer("Kategoriya nomini yuboring. Masalan: Oziq-ovqat")


@dp.message(AddProduct.category)
async def add_category(message: Message, state: FSMContext):
    category = (message.text or "").strip()
    if len(category) < 2 or len(category) > 80:
        await message.answer("Kategoriya 2–80 belgi oralig'ida bo'lsin.")
        return
    await state.update_data(category=category)
    await state.set_state(AddProduct.quantity)
    await message.answer("Miqdorini kiriting. Masalan: 1 yoki 1.5")


@dp.message(AddProduct.quantity)
async def add_quantity(message: Message, state: FSMContext):
    try:
        quantity = Decimal((message.text or "").strip().replace(",", "."))
        if quantity <= 0 or quantity > 1000000:
            raise InvalidOperation
    except InvalidOperation:
        await message.answer("Miqdor musbat son bo'lishi kerak. Masalan: 1.5")
        return
    await state.update_data(quantity=float(quantity))
    await state.set_state(AddProduct.unit)
    await message.answer("O'lchov birligini kiriting: dona, g, kg, ml, L, m, qadoq yoki to'plam")


@dp.message(AddProduct.unit)
async def add_unit(message: Message, state: FSMContext):
    unit = (message.text or "").strip()
    allowed = {"dona", "g", "kg", "ml", "l", "m", "qadoq", "to'plam"}
    if unit.lower() not in allowed:
        await message.answer("Birliklardan birini kiriting: dona, g, kg, ml, L, m, qadoq, to'plam")
        return
    await state.update_data(unit=unit)
    await state.set_state(AddProduct.price)
    await message.answer("Narxini so'mda kiriting. Faqat butun son. Masalan: 18000")


@dp.message(AddProduct.price)
async def add_price(message: Message, state: FSMContext):
    raw = (message.text or "").replace(" ", "").replace(",", "").strip()
    if not raw.isdigit() or int(raw) < 0 or int(raw) > 2_000_000_000:
        await message.answer("Narxni musbat butun son sifatida kiriting. Masalan: 18000")
        return

    data = await state.get_data()
    try:
        category_name = data["category"].strip()
        existing_categories = (
            supabase.table("categories")
            .select("id,name")
            .eq("store_id", STORE_ID)
            .execute()
            .data
        )
        category = next(
            (
                item for item in existing_categories
                if item["name"].strip().casefold() == category_name.casefold()
            ),
            None,
        )
        if category:
            category_id = category["id"]
        else:
            category_result = (
                supabase.table("categories")
                .insert({"store_id": STORE_ID, "name": category_name})
                .execute()
            )
            category_id = category_result.data[0]["id"]
        product = {
            "store_id": STORE_ID,
            "category_id": category_id,
            "name": data["name"],
            "quantity": data["quantity"],
            "unit": data["unit"],
            "price_uzs": int(raw),
            "availability": "unknown",
            "is_active": True,
        }
        result = supabase.table("products").insert(product).execute()
        product_id = result.data[0]["id"]
        await message.answer(
            "Mahsulot saqlandi!\n"
            f"Nomi: {data['name']}\n"
            f"Miqdori: {data['quantity']} {data['unit']}\n"
            f"Narxi: {money(int(raw))}\n"
            "Mavjudligi: aniqlanmagan\n"
            f"ID: {product_id}"
        )
    except Exception as exc:
        await message.answer("Saqlashda xatolik yuz berdi. Supabase sozlamalarini tekshiring.")
        print("Supabase insert error:", repr(exc))
    finally:
        await state.clear()


@dp.message(Command("categories"))
async def list_categories(message: Message):
    if not await deny_unless_admin(message):
        return
    try:
        result = (
            supabase.table("categories")
            .select("id,name")
            .eq("store_id", STORE_ID)
            .order("name")
            .limit(30)
            .execute()
        )
        if not result.data:
            await message.answer("Kategoriyalar hali yo'q. /category_add NOMI orqali qo'shing.")
            return
        lines = ["Kategoriyalar (30 tagacha):"]
        for category in result.data:
            lines.append(f"\n{category['name']}\nID: {category['id']}")
        await message.answer("\n".join(lines))
    except Exception as exc:
        await message.answer("Kategoriyalarni olishda xatolik yuz berdi.")
        print("Supabase category select error:", repr(exc))


@dp.message(Command("category_add"))
async def add_category_command(message: Message):
    if not await deny_unless_admin(message):
        return
    parts = (message.text or "").split(maxsplit=1)
    if len(parts) != 2:
        await message.answer("Format: /category_add Kategoriya nomi")
        return
    name = parts[1].strip()
    if len(name) < 2 or len(name) > 80:
        await message.answer("Kategoriya nomi 2–80 belgi oralig'ida bo'lsin.")
        return
    try:
        result = (
            supabase.table("categories")
            .insert({"store_id": STORE_ID, "name": name})
            .execute()
        )
        await message.answer(f"Kategoriya qo'shildi: {result.data[0]['name']}\nID: {result.data[0]['id']}")
    except Exception as exc:
        if is_duplicate_category_error(exc):
            await message.answer("Bu nomdagi kategoriya allaqachon mavjud. /categories orqali tekshiring.")
            return
        await message.answer("Kategoriyani qo'shishda xatolik yuz berdi.")
        print("Supabase category insert error:", repr(exc))


@dp.message(Command("category_rename"))
async def rename_category(message: Message):
    if not await deny_unless_admin(message):
        return
    parts = (message.text or "").split(maxsplit=2)
    if len(parts) != 3:
        await message.answer("Format: /category_rename CATEGORY_ID Yangi kategoriya nomi")
        return
    category_id = parse_category_id(parts[1])
    name = parts[2].strip()
    if not category_id:
        await message.answer("Kategoriya ID si noto'g'ri. /categories orqali to'g'ri ID ni oling.")
        return
    if len(name) < 2 or len(name) > 80:
        await message.answer("Kategoriya nomi 2–80 belgi oralig'ida bo'lsin.")
        return
    try:
        result = (
            supabase.table("categories")
            .update({"name": name})
            .eq("id", category_id)
            .eq("store_id", STORE_ID)
            .select("id,name")
            .execute()
        )
        if not result.data:
            await message.answer("Kategoriya topilmadi yoki bu do'konga tegishli emas.")
            return
        await message.answer(f"Kategoriya nomi yangilandi: {result.data[0]['name']}\nID: {result.data[0]['id']}")
    except Exception as exc:
        if is_duplicate_category_error(exc):
            await message.answer("Bu nomdagi kategoriya allaqachon mavjud. Boshqa nom tanlang.")
            return
        await message.answer("Kategoriyani nomlashda xatolik yuz berdi.")
        print("Supabase category update error:", repr(exc))


@dp.message(Command("category_delete"))
async def delete_category(message: Message):
    if not await deny_unless_admin(message):
        return
    parts = (message.text or "").split()
    if len(parts) not in {2, 3}:
        await message.answer(
            "Format: /category_delete CATEGORY_ID\n"
            "O'chirishni tasdiqlash: /category_delete CATEGORY_ID tasdiqlayman"
        )
        return
    category_id = parse_category_id(parts[1])
    if not category_id:
        await message.answer("Kategoriya ID si noto'g'ri. /categories orqali to'g'ri ID ni oling.")
        return
    if len(parts) == 2:
        await message.answer(
            f"Kategoriya {category_id} o'chiriladi. Tasdiqlash uchun:\n"
            f"/category_delete {category_id} tasdiqlayman\n\n"
            "Mahsulotlar o'chmaydi; shu kategoriyaga biriktirilgan mahsulotlar kategoriyasiz qoladi."
        )
        return
    if parts[2].casefold() != "tasdiqlayman":
        await message.answer("Tasdiqlash so'zi: tasdiqlayman")
        return
    try:
        result = (
            supabase.table("categories")
            .delete()
            .eq("id", category_id)
            .eq("store_id", STORE_ID)
            .select("id,name")
            .execute()
        )
        if not result.data:
            await message.answer("Kategoriya topilmadi yoki bu do'konga tegishli emas.")
            return
        await message.answer(
            f"Kategoriya o'chirildi: {result.data[0]['name']}\n"
            "Mahsulotlar saqlandi va kategoriyasiz qoldi."
        )
    except Exception as exc:
        await message.answer("Kategoriyani o'chirishda xatolik yuz berdi.")
        print("Supabase category delete error:", repr(exc))


@dp.message(Command("products"))
async def products(message: Message):
    if not await deny_unless_admin(message):
        return
    try:
        result = (
            supabase.table("products")
            .select("id,name,quantity,unit,price_uzs,availability,is_active")
            .eq("store_id", STORE_ID)
            .eq("is_active", True)
            .order("created_at", desc=True)
            .limit(30)
            .execute()
        )
        if not result.data:
            await message.answer("Hozircha mahsulotlar yo'q. /add orqali birinchi mahsulotni qo'shing.")
            return
        lines = ["Oxirgi 30 ta faol mahsulot:"]
        for p in result.data:
            lines.append(
                f"\n{p['name']} — {p['quantity']} {p['unit']} — {money(p['price_uzs'])}"
                f"\nMavjudligi: {p['availability']}\nID: {p['id']}"
            )
        await message.answer("\n".join(lines))
    except Exception as exc:
        await message.answer("Mahsulotlarni olishda xatolik yuz berdi.")
        print("Supabase select error:", repr(exc))


@dp.message(Command("price"))
async def change_price(message: Message):
    if not await deny_unless_admin(message):
        return
    parts = (message.text or "").split()
    if len(parts) != 3 or not parts[2].isdigit():
        await message.answer("Format: /price PRODUCT_ID YANGI_NARX\nMasalan: /price 123e... 19000")
        return
    product_id, new_price = parts[1], int(parts[2])
    try:
        result = (
            supabase.table("products")
            .update({"price_uzs": new_price})
            .eq("id", product_id)
            .eq("store_id", STORE_ID)
            .execute()
        )
        if result.data:
            await message.answer(f"Narx yangilandi: {money(new_price)}")
        else:
            await message.answer("Mahsulot topilmadi. ID ni tekshiring.")
    except Exception as exc:
        await message.answer("Narxni yangilashda xatolik yuz berdi.")
        print("Supabase update error:", repr(exc))


@dp.message(Command("stock"))
async def change_stock(message: Message):
    if not await deny_unless_admin(message):
        return
    parts = (message.text or "").split()
    if len(parts) != 3:
        await message.answer(
            "Format: /stock PRODUCT_ID in_stock|out_of_stock|unknown"
        )
        return
    product_id, availability = parts[1], parts[2]
    allowed = {"in_stock", "out_of_stock", "unknown"}
    if availability not in allowed:
        await message.answer("Holat: in_stock, out_of_stock yoki unknown")
        return
    try:
        result = (
            supabase.table("products")
            .update({"availability": availability})
            .eq("id", product_id)
            .eq("store_id", STORE_ID)
            .execute()
        )
        if result.data:
            await message.answer(f"Mavjudlik yangilandi: {availability}")
        else:
            await message.answer("Mahsulot topilmadi. ID ni tekshiring.")
    except Exception as exc:
        await message.answer("Mavjudlikni yangilashda xatolik yuz berdi.")
        print("Supabase stock update error:", repr(exc))


async def main():
    print("Admin bot ishga tushdi.")
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
