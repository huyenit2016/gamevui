"""Bộ sinh prompt ảnh. Mỗi chủ đề sinh 4–8 biến thể khác nhau về góc máy, thời điểm, chi tiết,
nhưng giữ chung "bộ nhận diện" (bảng màu, ánh sáng, logo nhỏ, không khí) để các ảnh nhất quán."""
import random

STYLES = {
    "anime_lofi": ("Anime Lofi", "anime lofi illustration, soft cel shading, gentle film grain"),
    "cinematic_anime": ("Cinematic Anime", "ultra-detailed anime cinematic illustration, dramatic composition, depth of field"),
    "japanese_anime": ("Japanese Anime", "classic japanese anime background art, hand-painted look, detailed environment"),
    "cozy_illustration": ("Cozy Illustration", "cozy storybook illustration, warm painterly textures"),
    "cyberpunk_lofi": ("Cyberpunk Lofi", "cyberpunk lofi illustration, holographic signs, chromatic neon reflections"),
    "realistic_cinematic": ("Realistic Cinematic", "photorealistic cinematic still, 35mm lens, shallow depth of field"),
    "ghibli_inspired": ("Ghibli-inspired cozy (original)", "original whimsical hand-painted cozy illustration inspired by classic anime films, no existing characters"),
    "pixel_art": ("Pixel Art", "detailed 16-bit pixel art, limited palette, crisp pixels"),
    "minimal_ambient": ("Minimalist Ambient", "minimalist ambient illustration, simple shapes, calm negative space"),
}

SCENES = {
    "rainy_night_developer": ("Rainy Night Developer", "a cozy developer workspace at midnight, a young programmer wearing headphones at a desk with dual monitors displaying code, a sleeping orange cat beside a steaming coffee mug, large floor-to-ceiling windows overlooking a futuristic city during heavy rainfall, raindrops sliding down the glass"),
    "cozy_study_room": ("Cozy Study Room", "a cozy study room with stacked books, a wooden desk, an open notebook, a warm desk lamp, potted plants and a window with soft rain"),
    "night_city_apartment": ("Night City Apartment", "a small high-rise apartment at night, a sofa by a huge window, glowing city skyline, a sleeping cat on a cushion"),
    "japanese_rainy_cafe": ("Japanese Rainy Cafe", "a quiet japanese cafe on a rainy evening, wooden counter, paper lanterns, steaming tea, rain on the street outside"),
    "mountain_cabin": ("Mountain Cabin", "a wooden mountain cabin interior, a window showing misty pine mountains, a mug of cocoa, a knitted blanket"),
    "beach_sunset": ("Beach Sunset", "a beach house balcony at sunset, gentle waves, a hammock, string lights, warm sky"),
    "forest_cabin": ("Forest Cabin", "a small cabin in a quiet forest at dusk, glowing windows, fireflies, soft fog between trees"),
    "space_station": ("Space Station", "a calm space station observation room, a large window showing earth and stars, a desk with a laptop and a plant"),
    "winter_bedroom": ("Winter Bedroom", "a warm bedroom on a snowy night, snow falling outside the window, fairy lights, a cat sleeping on the bed"),
    "library_midnight": ("Library at Midnight", "an old library at midnight, tall bookshelves, a reading desk with a green lamp, moonlight through arched windows"),
    "cyberpunk_bedroom": ("Cyberpunk Bedroom", "a compact cyberpunk bedroom, neon signs, a gaming setup, rain-streaked window with flying cars far away"),
    "coffee_shop_night": ("Coffee Shop at Night", "an empty coffee shop at night, warm pendant lights, a laptop on a table, rain on the big glass storefront"),
    "autumn_window": ("Autumn Window", "a window seat in autumn, falling orange leaves outside, a book and a cup of tea on the sill"),
    "fireplace_room": ("Fireplace Room", "a living room with a crackling fireplace, an armchair, a sleeping dog on a rug, snow outside"),
    "ocean_view_room": ("Ocean View Room", "a minimalist room overlooking a calm night ocean, moonlight path on the water, sheer curtains moving"),
}

# Bộ nhận diện chung: giữ nhất quán giữa các ảnh
IDENTITY = ("deep blue and purple neon lighting with a warm desk lamp accent, beautiful reflections, "
            "peaceful relaxing atmosphere, a small subtle neon sign reading 'huyenit' in lowercase purple, "
            "highly detailed environment, professional lofi music cover artwork")
NEGATIVE = ("text artifacts, watermark, blurry, lowres, deformed hands, extra fingers, distorted face, "
            "copyrighted characters, brand logos, oversaturated, jpeg artifacts")

CAMERAS = ["wide establishing shot", "over-the-shoulder view", "eye-level medium shot", "low angle cinematic shot",
           "slightly high angle view", "side view composition", "cozy close-up framing", "symmetrical centered framing"]
MOMENTS = ["at midnight", "late at night", "just after sunset", "in the quiet hours before dawn", "on a stormy night", "on a calm evening"]
DETAILS = ["soft steam rising from the cup", "a glowing mechanical keyboard", "headphones resting on the desk", "a small potted succulent",
           "a stack of programming books", "fairy lights along the shelf", "a notebook with handwritten notes", "distant lightning over the city",
           "puddles reflecting neon light", "a sleeping cat curled in a blanket"]
LIGHTING = {"neon": "purple and blue neon glow", "warm": "warm golden lamp light", "moon": "cool moonlight", "mixed": "mixed warm lamp and cool neon light"}


def aspect_phrase(aspect: str) -> str:
    return {"16:9": "16:9 landscape composition", "9:16": "9:16 vertical composition", "1:1": "square composition"}.get(aspect, "16:9 landscape composition")


def generate_prompts(style: str, scene: str, count: int = 4, seed: int | None = None, aspect: str = "16:9",
                     lighting: str = "mixed", camera: str | None = None, extra: str = "") -> list[dict]:
    """Sinh `count` (4..8) prompt khác nhau cho một chủ đề. Cùng seed → cùng kết quả."""
    count = max(4, min(8, int(count)))
    style_txt = STYLES.get(style, STYLES["anime_lofi"])[1]
    scene_txt = SCENES.get(scene, SCENES["rainy_night_developer"])[1]
    rng = random.Random(seed if seed is not None else 2026)
    cams = rng.sample(CAMERAS, k=min(count, len(CAMERAS)))
    out = []
    for i in range(count):
        cam = camera or cams[i % len(cams)]
        moment = rng.choice(MOMENTS)
        details = ", ".join(rng.sample(DETAILS, k=2))
        parts = [f"An {style_txt} of {scene_txt}", moment, cam, details, LIGHTING.get(lighting, LIGHTING["mixed"]),
                 IDENTITY, aspect_phrase(aspect)]
        if extra.strip():
            parts.insert(1, extra.strip())
        out.append({"index": i, "prompt": ", ".join(parts) + ".", "negative": NEGATIVE, "camera": cam, "moment": moment})
    return out


def refine_prompt(prompt: str, instruction: str) -> str:
    """Trợ lý gợi ý prompt theo luật (không gọi AI): thêm/bớt chi tiết theo từ khoá trong yêu cầu."""
    p = prompt.strip().rstrip(".")
    ins = instruction.lower()
    rules = [
        (("mưa", "rain"), "heavy rain streaks on the glass"),
        (("tuyết", "snow"), "gentle snowfall outside"),
        (("sấm", "chớp", "lightning", "thunder"), "distant lightning illuminating the clouds"),
        (("cam", "orange"), "warm orange accent highlights"),
        (("mèo", "cat"), "a sleeping orange cat"),
        (("ấm", "warm"), "warm golden lamp light"),
        (("tím", "purple"), "stronger purple neon glow"),
        (("xanh", "blue"), "deep blue night tones"),
        (("cây", "plant"), "lush green potted plants"),
        (("lửa", "fire"), "a crackling fireplace glow"),
    ]
    for keys, add in rules:
        if any(k in ins for k in keys) and add not in p:
            p += ", " + add
    return p + "."
