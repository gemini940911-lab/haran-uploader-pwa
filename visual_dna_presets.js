/**
 * Haran Visual DNA Presets (Clusters 1-11 + Face/Body Override Protocol)
 *
 * Verbatim mechanical assembly presets for Haran Atelier image prompts.
 * Zero sanitization, zero local filesystem paths (safe for public PWA deployment).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.HaranVisualDnaPresets = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CLUSTERS = [
  {
    "id": "CL_01",
    "num": 1,
    "code": "PORCELAIN_HAUTE_FANTASY_COUTURE",
    "nameKo": "도자기풍 오뜨 꾸뛰르 판타지",
    "anchors": [
      "IMG_105",
      "IMG_134",
      "IMG_138",
      "IMG_141"
    ],
    "defaultBodyMode": "FEMALE_UNREAL_EXTREME_GLAMOUR",
    "compactStyle": "2.5D digital couture illustration, porcelain skin shader, elongated fashion silhouette, micro-dense antique gold brocade embroidery, sheer translucent fabric layers, flowing cascades, soft high-key studio lighting, rich crimson and obsidian palette, pristine concept design finish.",
    "masterBase": "A refined 2.5D digital fashion editorial illustration of {SUBJECT}, styled with elongated haute couture proportions and delicate anime-concept aesthetics. The figure features flawless porcelain skin with soft subsurface scattering and elegant, expressive features. Adorned in sumptuous, multi-layered garments of sheer organza and heavyweight brocade, intricately patterned with micro-detailed antique gold floral embroidery and metallic leafing. Voluminous drapery cascades with fluid grace, accented by ornate hanging tassels, polished metal clasps, and delicate jewelry. Rendered under soft high-key studio lighting with gentle rim glow and clean ambient fills, creating luminous fabric translucency without harsh shadows. Pristine concept art finish, rich crimson, black, and ivory palette, anti-photographic digital elegance.",
    "designSheetAddon": "Presented as a comprehensive design reference sheet layout, featuring front, side, and rear turnaround poses alongside labeled detail insets of fabric patterns, accessories, and structural layers.",
    "negative": "photorealistic, DSLR photo, realistic skin pores, camera flash, flat daylight, historical drama still, stiff cosplay costume, cheap polyester, 3D clay render, muddy textures, Western comic style, low quality, blurred linework"
  },
  {
    "id": "CL_02",
    "num": 2,
    "code": "OBSIDIAN_NACRE_EDITORIAL",
    "nameKo": "흑자개 오뜨 꾸뛰르 로열 화보",
    "anchors": [
      "IMG_001",
      "IMG_007",
      "IMG_009",
      "IMG_093"
    ],
    "defaultBodyMode": "FEMALE_UNREAL_STANDARD",
    "compactStyle": "High-fashion CG editorial aesthetic, obsidian black and ivory pearl palette with micro-dense metallic bullion embroidery and iridescent nacre inlays. Flawless porcelain skin, soft studio rim lighting, elongated majestic silhouette, layered cascading drapery, neutral cyclorama backdrop, ultra-clean digital polish.",
    "masterBase": "A hyper-polished couture CG editorial illustration of {SUBJECT}, staged in a minimalist neutral grey studio setting. The subject displays an elongated statuesque posture clothed in layered royal couture of deep obsidian black brocade and luminous pearl-white fabrics. Every layer is covered in hyper-dense metallic bullion embroidery, ornate scrolling filigree, and shimmering mother-of-pearl inlays. Gentle diffused studio illumination sculpts the silhouette, catching crisp specular highlights along metallic braids and suspended pearl jewels, contrasted against smooth porcelain-finished skin. The composition exhibits absolute imperial elegance, cascading floor-length drapery, and immaculate high-end finish without photographic imperfection.",
    "designSheetAddon": "Presented as an editorial haute-couture character design sheet with full-body front view, rear view, and multiple inset macro close-ups showcasing embroidery, collar, and jewelry details.",
    "negative": "DSLR candid, visible skin pores, blemishes, harsh camera flash, flat daylight, low-budget drama still, cheap cosplay fabrics, plastic props, modern clothing, noisy film grain, washed out tones"
  },
  {
    "id": "CL_03",
    "num": 3,
    "code": "ARISTOCRATIC_OPULENT_COUTURE_CG",
    "nameKo": "귀족풍 오트쿠튀르 CG",
    "anchors": [
      "IMG_040",
      "IMG_073",
      "IMG_079",
      "IMG_090",
      "IMG_112"
    ],
    "defaultBodyMode": "FEMALE_UNREAL_STANDARD",
    "compactStyle": "Hyper-polished cinematic fantasy editorial style, porcelain skin shader, elongated couture silhouette, dense antique gold brocade embroidery, layered silk damask textures, luminous soft directional rim lighting, sophisticated rich color grade, dignified aristocratic aura.",
    "masterBase": "A hyper-polished high-fantasy cinematic editorial illustration of {SUBJECT}. The figure embodies idealized couture proportions, porcelain skin with soft subsurface glow, and elegant poise. Adorned in sumptuous multi-layered robes featuring intricate gold bullion filigree, raised jacquard damask, and translucent silk gauze accents. Illuminated by soft directional key light and delicate atmospheric rim lighting that catches metallic embroidery threads and glossy textures. Captured in crisp high-fashion editorial framing with rich cinematic depth, painterly clarity, and an opulent, aristocratic finish.",
    "designSheetAddon": "Arranged as an haute couture fashion design reference sheet, featuring front view, three-quarter angle, and labeled close-up insets of garment tailoring details.",
    "negative": "candid snapshot, harsh camera flash, raw skin pores, blemishes, flat daylight, modern plastic textures, cheap cosplay fabrics, oversaturated colors, blurry textiles"
  },
  {
    "id": "CL_04",
    "num": 4,
    "code": "MONUMENTAL_NOCTURNE_OPULENCE",
    "nameKo": "야상곡 궁궐의 웅장한 화려함",
    "anchors": [
      "IMG_016",
      "IMG_017",
      "IMG_018",
      "IMG_019"
    ],
    "defaultBodyMode": "NONE",
    "compactStyle": "Monumental imperial architecture style, hyper-polished CG finish, mirror-like obsidian floors, intricate mother-of-pearl and gilded lacquer inlays, warm amber lantern chiaroscuro, indigo night sky, atmospheric volumetric mist, sweeping perspective, crystal-clear reflections.",
    "masterBase": "A breathtaking hyper-polished cinematic architectural rendering of {SUBJECT}, built in monumental scale with sweeping multi-tiered roofs. The environment is framed by polished obsidian stone floors reflecting lantern light with mirror-like clarity, adorned with intricate mother-of-pearl inlays and gold lacquer detailing. Warm silk lanterns illuminate the scene with amber chiaroscuro, contrasting against a cool indigo twilight sky and moonlit atmospheric haze. Featuring soaring ornate pillars, delicate floral balustrades, and tranquil reflecting pools, rendered with pristine CG polish and breathtaking architectural perspective.",
    "designSheetAddon": "Architectural presentation layout including wide landscape exterior framing, symmetrical interior cross-section, and detailed macro cutaways of ornamental lacquer inlays.",
    "negative": "DSLR amateur photo, tourist snapshot, flat daylight, modern concrete, dull materials, noisy texture, washed-out lighting, plastic rendering, distorted perspective"
  },
  {
    "id": "CL_05",
    "num": 5,
    "code": "OBSIDIAN_PEARL_COURT_CONCEPT",
    "nameKo": "흑요석 은사 궁중 콘셉트 아트",
    "anchors": [
      "IMG_006",
      "IMG_068",
      "IMG_100",
      "IMG_149"
    ],
    "defaultBodyMode": "FEMALE_UNREAL_STANDARD",
    "compactStyle": "Polished 2.5D digital concept art style, stylized graceful proportions, porcelain subsurface skin, deep obsidian and silver monochrome palette, multi-layered silk robes with dense silver thread embroidery and nacre jewelry, diffused studio lighting, delicate silver rim light, high-end fantasy character design sheet aesthetic, pin-sharp finish.",
    "masterBase": "A breathtaking high-fantasy concept art illustration of {SUBJECT}, executed in an opulent 2.5D stylized character design aesthetic. The subject features porcelain matte skin with delicate subsurface scattering, stylized anime-proportioned facial contours, and an elongated graceful silhouette. Attired in voluminous, multi-layered formal court robes composed of obsidian black brocade, raw silk gauze, and pale ivory undergarments, adorned with micro-embroidered silver filigree and botanical wave patterns. Intricate mother-of-pearl hairpins and polished silver tassel ornaments embellish an elegant updo. Rendered with refined museum studio rim lighting, soft ambient occlusion, and subtle metallic specular sheen along every woven metallic thread. Pure fantasy editorial finish, crisp structural lines, elegant sweeping fabric weight, and an austere, dignified atmosphere devoid of modern photographic imperfections or casual realism.",
    "designSheetAddon": "Presented as a comprehensive character design reference sheet with full-body front and profile turnarounds, detailed close-up insets of ornate hairpins, jewelry, textile swatches, and structural garment schematics.",
    "negative": "photorealistic DSLR photo, visible skin pores, harsh flash, casual snapshots, western medieval armor, sloppy lineart, neon oversaturation, 3d plastic toy finish, stiff mannequin pose"
  },
  {
    "id": "CL_06",
    "num": 6,
    "code": "HAUTE_BROCADE_CHIAROSCURO",
    "nameKo": "고혹적 금은사 치아로스쿠로 럭셔리",
    "anchors": [
      "IMG_061",
      "IMG_099",
      "IMG_139",
      "IMG_153"
    ],
    "defaultBodyMode": "FEMALE_UNREAL_EXTREME_GLAMOUR",
    "compactStyle": "High-polish 2.5D concept art style, statuesque elongated proportions, porcelain skin, dense metallic brocade embroidery, translucent silk layers, dramatic crimson-gold chiaroscuro, crisp digital illustrative finish.",
    "masterBase": "A hyper-polished 2.5D fantasy editorial concept illustration of {SUBJECT}. Rendered with luminous porcelain skin, subtle subsurface scattering, and statuesque elongated proportions. The figure features layered sheer organza, diaphanous silk wraps, and heavy jacquard fabric intricately woven with metallic thread embroidery. Atmospheric warm crimson-gold chiaroscuro rim lighting casts radiant glows against deep shadowed backdrops. Completed with pristine digital brushwork, floating tassels, and razor-sharp ornamental textures devoid of photographic grain.",
    "designSheetAddon": "Comprehensive character turnaround sheet, displaying front, profile, and rear angles alongside detailed close-up cutaways of textiles, ornaments, and layered tailoring against an archival parchment background.",
    "negative": "photorealistic skin pores, DSLR candid photo, raw flash, mundane cosplay, nylon texture, flat daytime lighting, unrendered clay 3D, modern Western clothing, chibi proportions, blurry textures"
  },
  {
    "id": "CL_07",
    "num": 7,
    "code": "IMPERIAL_COUTURE_CONCEPT",
    "nameKo": "궁중 오트쿠튀르 컨셉 아트",
    "anchors": [
      "IMG_054",
      "IMG_070",
      "IMG_095",
      "IMG_154"
    ],
    "defaultBodyMode": "FEMALE_UNREAL_STANDARD",
    "compactStyle": "Haute-couture 2.5D fantasy character illustration style: statuesque proportions, flawless porcelain skin, structured layered tailoring, dense bullion embroidery, silver and gold filigree inlays. Rendered with clean diffuse studio lighting, subtle metallic specular highlights, deep rich color palettes with ivory contrast, and crisp painterly semi-realism.",
    "masterBase": "A hyper-polished 2.5D high-fantasy couture illustration of {SUBJECT}, portrayed in statuesque aristocratic poise. The design features structured tailoring layered with sweeping drapery, embellished with dense bullion embroidery, filigree inlays, and lustrous metallic accents. Surface rendering balances porcelain skin with realistic textile shaders, including heavyweight brocade, satin sheens, and polished leather. Illumination is soft and diffuse with crisp specular catchlights across precious metal details, emphasizing immaculate artisan craftsmanship. Rendered against a muted, neutral atelier backdrop with refined values, pristine clarity, and high-fashion fantasy concept art aesthetics.",
    "designSheetAddon": "Presented as an archival costume design sheet with full-body turnaround views, movement poses, and magnified inset callouts highlighting embroidery textures and accessories.",
    "negative": "DSLR candid photograph, skin blemishes, raw pores, mundane modern clothing, casual background, rough sketch, oversaturated colors, harsh camera flash, plastic 3D doll finish"
  },
  {
    "id": "CL_08",
    "num": 8,
    "code": "OBSIDIAN_LACQUER_BESPOKE_CRAFT",
    "nameKo": "칠흑 흑칠과 자개 금상감 황실 공예",
    "anchors": [
      "IMG_025",
      "IMG_027",
      "IMG_028",
      "IMG_029",
      "IMG_032"
    ],
    "defaultBodyMode": "NONE",
    "compactStyle": "Hyper-polished bespoke luxury artifact render, featuring deep glossy obsidian lacquer surfaces, intricate iridescent mother-of-pearl marquetry, micro-engraved bullion gold filigree, and polished dark walnut grain. Cold blued steel with damascene detailing, illuminated by controlled dark studio softbox lighting and razor-sharp rim catchlights against an understated neutral backdrop, capturing immaculate craftsmanship and royal opulence without photographic noise.",
    "masterBase": "A hyper-polished luxury artifact editorial illustration of {SUBJECT}, presented in a prestigious museum exhibition aesthetic. The composition features pristine obsidian lacquer finishes with soft mirror reflections, juxtaposed against polished burl hardwood and cold engraved blued steel. Intricate micro-inlays of iridescent mother-of-pearl and delicate bullion gold filigree trace flowing botanical tendrils and heraldic motifs across every contour. Dramatic dark studio rim lighting casts sharp specular highlights along beveled edges and engraved grooves, set against an atmospheric deep-charcoal gradient backdrop. Ultra-precise material definition, tactile contrast, and magnificent chiaroscuro control, elevated beyond flat realism into pure bespoke artisanal splendor.",
    "designSheetAddon": "Comprehensive luxury design sheet layout, featuring orthographic profile, top and three-quarter views, isolated macro material close-ups, subtle dimension text, and a velvet-lined fitted presentation case.",
    "negative": "DSLR candid snapshot, mundane museum tourist photo, harsh direct camera flash, flat daylight, plastic 3D toy finish, low-resolution textures, rough pixelated edges, blurry engravings, modern industrial mass production, fingerprints, smudges, dust, human figures"
  },
  {
    "id": "CL_09",
    "num": 9,
    "code": "OBSIDIAN_NACRE_COURT_CONCEPT",
    "nameKo": "흑칠 나전 궁중 콘셉트 아트",
    "anchors": [
      "IMG_004",
      "IMG_005",
      "IMG_063",
      "IMG_066"
    ],
    "defaultBodyMode": "FEMALE_UNREAL_STANDARD",
    "compactStyle": "Imperial court concept render style, obsidian black and ivory silks, dense silver bullion embroidery, shimmering mother-of-pearl inlay, ornate filigree jewelry. Dark studio chiaroscuro lighting, crisp metallic rim speculars, flowing floor-length drape, dignified noble silhouette, ultra-polished editorial finish.",
    "masterBase": "A cinematic high-fashion concept render of {SUBJECT}, styled in magnificent imperial court attire. Designed with layered jet-black obsidian robes paired with ivory inner silks, decorated with dense silver bullion needlework and radiant mother-of-pearl inlay. Directional studio chiaroscuro lighting defines the heavy fabric folds and produces subtle specular gleams on polished metallic filigree. The silhouette features an upright dignified posture, wide trailing sleeves, and a long floor-sweeping train. Adorned with handcrafted silver jewelry, ornate clasps, and hanging tassels. Set against a muted dark studio backdrop, rendered with clean digital concept art precision, porcelain skin tone, and refined imperial restraint.",
    "designSheetAddon": "Presented as a comprehensive imperial costume design sheet, featuring multi-angle turnaround views, macro material insets of embroidery and jewelry, clean dark gray backdrop.",
    "negative": "candid snapshot, DSLR photo, casual wear, harsh flash, blurry textures, skin pores, blown-out lighting, modern day setting, cheap plastic 3D render, cartoonish, desaturated mud"
  },
  {
    "id": "CL_10",
    "num": 10,
    "code": "NOBLE_ACADEMIC_ILLUSTRATION",
    "nameKo": "고결한 환상 복식 일러스트",
    "anchors": [
      "IMG_096",
      "IMG_097"
    ],
    "defaultBodyMode": "FEMALE_UNREAL_STANDARD",
    "compactStyle": "High-fantasy character illustration style, refined digital painterly finish, soft diffuse studio lighting, cream textured backdrop. Elongated fashion silhouette, intricate antique gold filigree embroidery, polished leather, dignified posture, multi-layered tailored drapery, semi-matte porcelain skin, anti-photographic rendering.",
    "masterBase": "A refined high-fantasy character concept illustration of {SUBJECT}, captured in an elegant full-length standing pose against a soft, textured cream parchment background. Rendered in a polished digital painterly style with subtle line definition and porcelain skin shading. Featuring an elongated, graceful silhouette adorned with lavish antique gold filigree embroidery, burnished leather accessories, and intricate metallic clasps. Soft diffuse studio illumination casts subtle shadows across multi-layered, tailored textiles, highlighting satin sheen, matte gathers, and polished leather boots. The presentation balances aristocratic dignity, restrained modesty, and immaculate ornamental craftsmanship with zero photographic artifacts.",
    "designSheetAddon": "Model sheet layout with front view, side profile turnaround, and detailed close-up insets of garment embroidery, belt clasps, and accessories.",
    "negative": "DSLR photo, realistic skin pores, camera flash, harsh outdoor lighting, modern clothing, casual snapshot, low resolution, 3D render plastic look, oversaturation."
  },
  {
    "id": "CL_11",
    "num": 11,
    "code": "CRIMSON_GLAMOUR_COURT",
    "nameKo": "진홍빛 궁정 글래머 판타지",
    "anchors": [
      "IMG_135",
      "IMG_136",
      "IMG_137",
      "IMG_140"
    ],
    "defaultBodyMode": "FEMALE_UNREAL_EXTREME_GLAMOUR",
    "compactStyle": "Hyper-polished 2.5D fantasy editorial illustration, smooth porcelain subsurface skin, deep crimson and cream gossamer silks, ornate gold filigree floral embroidery, warm chiaroscuro lantern lighting, elongated graceful proportions, dark reflective lacquer hall, high glamour and opulent tactile micro-detail.",
    "masterBase": "A hyper-polished high-fantasy CG editorial illustration of {SUBJECT}, depicted with porcelain-smooth subsurface scattering skin and idealized fashion-forward elongated proportions. The subject is adorned in lavish deep crimson and pearl-tinted gossamer drapery, layered with sheer translucent silks, micro-embroidered gold filigree, hanging tassels, and jeweled floral hairpins. Set within a dark opulent palace hall illuminated by warm glowing paper lanterns and rich candlelight chiaroscuro, casting golden specular rim lights and glossy reflections across polished ebony wooden floors. Masterful 2.5D stylized rendering, soft atmospheric haze, sweeping gravity-defying fabrics, and an immaculate cinematic finish free of candid photographic artifacts.",
    "designSheetAddon": "Multi-angle character design sheet, full-length front dynamic pose, rear view inset, and detailed close-ups of ornate filigree hairpins and fabric textures.",
    "negative": "DSLR candid photograph, visible skin pores, blemishes, harsh direct flash, flat daylight, historical TV drama screenshot, cheap costume, stiff plastic textures, low resolution, blurry details."
  }
];

  const BODY_PRESETS = {
  "FEMALE_UNREAL_STANDARD": {
    "id": "FEMALE_UNREAL_STANDARD",
    "label": "여성 표준 초현실 미형 · 8.5~9등신 (정복/사복)",
    "prompt": "[FACE & BODY OVERRIDE — UNREAL IDEALIZATION]:\nSculpted with an impossible, otherworldly East Asian porcelain-doll beauty (early-20s ethereal fantasy goddess aesthetic, hyper-idealized BJD and high-budget Korean/Chinese fantasy CG facial structure): a tiny delicate oval V-line face with soft smooth cheeks (no prominent angular cheekbones, no square jaw), large luminous almond-shaped eyes with glossy catchlights, wispy lashes, delicate peach-rose under-eye blush, a petite finely sculpted straight nose, small plush rose-petal gradient lips, translucent cool-ivory alabaster skin with soft subsurface radiance and zero pores, framed by delicate wispy loose hair tendrils softening the temples and neck.\nBody proportioned to an extraordinary 8.5-to-9-head fantasy silhouette: tiny head, long slender swan neck, delicate sloping collarbones, dramatically cinched wasp-narrow high waist, sculpted full feminine bust and gracefully curved hips creating an unmistakable hourglass S-curve silhouette even through tailored coats or ceremonial robes, and exceptionally long, slender, gracefully sculpted legs elongated further by sleek heeled footwear. Poised in an elegant subtle contrapposto stance with slender delicate hands."
  },
  "FEMALE_UNREAL_EXTREME_GLAMOUR": {
    "id": "FEMALE_UNREAL_EXTREME_GLAMOUR",
    "label": "여성 극단 관능 · 글래머 S라인 (하이슬릿/시스루)",
    "prompt": "[FACE & BODY OVERRIDE — EXTREME FANTASY GLAMOUR]:\nSculpted with breathtaking, surreal East Asian porcelain-doll beauty (ethereal fantasy enchantress aesthetic, hyper-idealized BJD and AAA East Asian game CG facial geometry): tiny delicate heart-shaped V-line face, zero harsh cheekbones or jawlines, large mesmerizing glossy almond eyes with dreamy sultry gaze and soft peach-crimson eye-corner flush, tiny refined straight nose, plush glossy gradient rose lips, luminous translucent alabaster skin glowing with soft pearlescent subsurface sheen, framed by flowing feathery hair tendrils.\nExaggerated, gravity-defying 9-head fantasy glamour anatomy: impossibly tiny head and long graceful neck, dramatic sculpted hourglass figure with voluptuous high-set bust, ultra-narrow corseted wasp waist, lush curved hips, tautly sculpted athletic-slender midriff, and endlessly elongated slender thighs and legs in high-arched ornate heels. Dynamic alluring S-curve contrapposto pose with fluid, weightless hair and sheer fabric motion."
  },
  "MALE_UNREAL_ARISTOCRAT": {
    "id": "MALE_UNREAL_ARISTOCRAT",
    "label": "남성 초현실 미남 · 9등신 귀족 체형",
    "prompt": "[FACE & BODY OVERRIDE — UNREAL ARISTOCRATIC MALE]:\nSculpted with transcendent, hyper-idealized East Asian fantasy prince beauty (ethereal manhwa/AAA fantasy CG aristocratic aesthetics): refined slender sculpted jawline with sharp yet graceful features, elongated aristocratic phoenix eyes with luminous sharp gaze, tall finely chiseled straight nose bridge, delicate sculpted lips, flawless luminous porcelain-ivory skin with zero rugged pores, zero stubble, and zero aged lines, accented by soft wispy hair strands framing the temples.\nTowering 9-head heroic imperial proportions: small refined head, long strong neck, broad aristocratic sculpted shoulders tapering sharply into a lean narrow waist, dramatic inverted-triangle torso, and exceptionally long slender legs creating a commanding, statuesque royal silhouette even in layered coats or robes."
  },
  "NONE": {
    "id": "NONE",
    "label": "체형 블록 미적용 (건축 · 기물 · 미성년 시점)",
    "prompt": ""
  }
};

  const FACE_BODY_NEGATIVE = "prominent wide cheekbones, angular Western-editorial Asian model face, mature 30s runway face, square heavy jaw, small narrow eyes, harsh slicked-back bun without loose strands, realistic skin pores, nasolabial folds, tanned rugged skin, average 6.5 or 7-head proportions, stocky torso, straight boxy tube waist, flat chested shapeless coat silhouette, short thick legs, clunky flat boots, stiff military mannequin posture, Netflix historical drama actor look, candid DSLR portrait";

  const CLUSTER_BY_ID = Object.create(null);
  for (const cl of CLUSTERS) {
    CLUSTER_BY_ID[cl.id] = cl;
  }

  function getCluster(clusterId) {
    const key = String(clusterId || 'CL_03').trim().toUpperCase();
    return CLUSTER_BY_ID[key] || CLUSTER_BY_ID.CL_03 || CLUSTERS[0];
  }

  function getBodyPreset(bodyMode) {
    const key = String(bodyMode || 'FEMALE_UNREAL_STANDARD').trim().toUpperCase();
    return BODY_PRESETS[key] || BODY_PRESETS.FEMALE_UNREAL_STANDARD;
  }

  return {
    CLUSTERS,
    BODY_PRESETS,
    FACE_BODY_NEGATIVE,
    getCluster,
    getBodyPreset,
  };
});
