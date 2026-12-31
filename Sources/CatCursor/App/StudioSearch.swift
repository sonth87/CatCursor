import Foundation

/// Finds animals and pointers by their name in English, Vietnamese or Chinese, whichever language the app speaks, with the accents or
/// without, and by other words for them, the signs of the zodiac among them.
enum StudioSearch {
  /// Those whose words match. Accents count when they are typed and somebody has them: "tý" is the rat, "tỵ" the snake, "ty" both.
  static func filter<Item>(_ items: [Item], by query: String, words: (Item) -> String) -> [Item] {
    let query = tidy(query)
    guard !query.isEmpty else { return items }
    let known = items.map { ($0, " " + tidy(words($0))) }
    // Chinese has no spaces: there a match may start anywhere, elsewhere only where a word does, or "ty" would find a beauty
    let start = query.unicodeScalars.contains { (0x3400...0x9FFF).contains($0.value) } ? query : " " + query
    let exact = known.filter { $0.1.contains(start) }
    if plain(query) != query, !exact.isEmpty { return exact.map(\.0) }
    let bare = plain(start)
    let loose = known.filter { plain($0.1).contains(bare) }
    if !loose.isEmpty { return loose.map(\.0) }
    return known.filter { plain($0.1).contains(plain(query)) }.map(\.0)
  }

  /// Lower case, one space between words, and one way of writing each accent.
  private static func tidy(_ text: String) -> String {
    text.precomposedStringWithCanonicalMapping.lowercased()
      .components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty }.joined(separator: " ")
  }

  private static func plain(_ text: String) -> String {
    text.folding(options: .diacriticInsensitive, locale: nil).replacingOccurrences(of: "đ", with: "d")
  }

  // MARK: animals

  static func words(for style: CatStyle) -> String {
    let names = style.isBuiltin ? CatLang.packs.compactMap { $0.strings["style.\(style.id)"] } : []
    return ([style.displayTitle, style.name] + names + [kin(style.species.family), others[style.id] ?? ""]).joined(separator: " , ")
  }

  /// What a whole family is called, and its sign.
  private static func kin(_ family: CatSpecies.Family) -> String {
    switch family {
    case .rat: "rat tý tí chuột 鼠 子鼠"
    case .ox: "ox sửu trâu bò 牛 丑牛"
    case .tiger: "dần 虎 寅虎"
    case .cat: "cat kitty mão mẹo mèo 猫 卯"
    case .dragon: "dragon thìn rồng 龙 龍 辰龙"
    case .snake: "snake tỵ tị rắn 蛇 巳蛇"
    case .horse: "horse ngọ ngựa 马 馬 午马"
    case .goat: "goat sheep mùi dê cừu 羊 未羊"
    case .monkey: "monkey ape thân khỉ 猴 申猴"
    case .bird: "bird chicken dậu gà chim 鸡 雞 鸟 酉鸡"
    case .dog: "dog puppy tuất chó cún 狗 犬 戌狗"
    case .pig: "pig hợi lợn heo 猪 豬 亥猪"
    case .crab: "crab cua sea biển 蟹 海"
    case .octopus: "octopus bạch tuộc mực sea biển 章鱼 海"
    case .vehicle: "vehicle xe xe cộ phương tiện 车 交通工具"
    }
  }

  private static let others: [String: String] = [
    "midnight": "black mèo đen mèo mun 黑猫", "marmalade": "orange ginger mèo vàng mèo cam mèo mướp 橘猫", "siamese": "thai mèo xiêm",
    "tiger": "hổ cọp hùm", "panther": "beo", "leopard": "beo", "capybara": "chuột lang nước", "hamster": "chuột hamster",
    "horse": "pony", "unicorn": "kỳ lân ngựa một sừng", "chimp": "vượn", "gorilla": "vượn", "turkey": "gà lôi",
    "peacock": "chim công khổng tước", "ostrich": "chim đà điểu", "dachshund": "sausage lạp xường xúc xích", "poodle": "chó xù 泰迪",
    "pickup": "car ô tô xe hơi 汽车", "vf3": "vinfast car ô tô xe hơi 汽车", "phantom": "rolls royce car ô tô xe hơi 汽车",
    "motorbike": "motorcycle xe gắn máy mô tô", "truck": "lorry ô tô tải 货车", "plane": "airplane aircraft phi cơ tàu bay",
    "helicopter": "máy bay trực thăng", "boat": "ship xuồng thuyền tàu 船", "submarine": "tàu lặn 潜艇", "titanic": "ship tàu thủy 船",
  ]

  // MARK: pointers

  static func words(for shape: CatPointerStyle) -> String {
    let more =
      switch shape {
      case .none: "none hide ẩn không 隐藏 无"
      case .dot: "dot chấm tròn 圆点"
      case .ring: "ring circle vòng tròn 圆环"
      }
    return shape.label + " , " + more
  }

  static func words(for pack: PointerPack) -> String {
    [pack.name, pack.id, pack.author, pointers[pack.id] ?? ""].joined(separator: " , ")
  }

  /// The packs only have an English name of their own.
  private static let pointers: [String: String] = [
    "aquarium": "fish bể cá thủy cung 水族馆 鱼", "bubblegum": "pink kẹo cao su hồng 泡泡糖 粉色", "gauntlet": "glove găng tay giáp 手套 护手",
    "chocolate": "sô cô la 巧克力", "blossom": "flower hoa nở 花", "cathedral": "church nhà thờ kính màu 教堂", "foil": "giấy bạc 锡纸 箔",
    "knit": "wool len đan 针织 毛线", "katana": "sword kiếm nhật 武士刀 剑", "beacon": "yellow đèn hiệu vàng 灯塔 黄色",
    "spectrum": "rainbow cầu vồng quang phổ 彩虹 光谱", "magma": "lava dung nham 岩浆", "origami": "giấy gấp 折纸", "hackneyed": "cổ điển 经典",
    "unicorn": "kỳ lân ngựa một sừng 独角兽", "squid": "mực 鱿鱼", "pizza": "bánh 披萨 比萨", "synthwave": "retro hoàng hôn 合成波 复古",
    "kitty": "cat black mèo đen con mèo 黑猫 猫咪", "boop": "cat paw white finger chân mèo móng ngón trỏ chỉ tay trắng 猫爪 手指 白色", "toe-beans": "cat paw chân mèo đệm thịt 猫爪 肉垫", "paws": "cat chân mèo 猫爪", "sticker": "blue nhãn dán xanh 贴纸 蓝色", "gel": "red thạch đỏ 凝胶 红色", "pixel": "điểm ảnh 像素",
    "paper": "plane giấy máy bay giấy 纸飞机", "ink": "black mực đen 墨水 黑色", "dot": "chấm tròn 圆点", "line": "nét đường kẻ 线条",
    "wedge": "white nêm trắng 楔形 白色", "needle": "kim 针", "frost": "ice sương giá băng 霜 冰", "bauhaus": "đỏ 包豪斯",
    "amethyst": "purple crystal thạch anh tím 紫水晶", "anchor-points": "vector điểm neo 锚点", "arcana": "tarot sword bí thuật 奥秘 塔罗",
    "archer": "arrow cung thủ mũi tên 弓箭手 箭", "art-nouveau": "tân nghệ thuật 新艺术", "bamboo": "tre trúc 竹子",
    "banknote": "money tiền giấy 钞票 钱", "barcode": "mã vạch 条形码", "baton": "gậy chỉ huy 指挥棒", "beads": "hạt cườm 珠子",
    "bento": "food cơm hộp đũa 便当", "birthday": "cake sinh nhật bánh 生日 蛋糕", "blaze": "fire lửa cháy 火焰", "blinds": "rèm sáo 百叶窗",
    "block": "khối 方块", "blueprint": "bản vẽ thiết kế 蓝图", "brass": "gold đồng thau vàng 黄铜", "candy-shop": "sweet kẹo tiệm kẹo 糖果店",
    "capsule": "pill viên thuốc con nhộng 胶囊", "carbon": "sợi than 碳纤维", "cardboard": "box bìa các tông 纸板", "carrot": "cà rốt 胡萝卜",
    "cave-painting": "tranh hang động 洞穴壁画", "chalkboard": "bảng phấn 黑板 粉笔", "checkmate": "chess cờ vua chiếu tướng 国际象棋 将军",
    "cheese": "phô mai 奶酪 芝士", "chili": "pepper ớt cay 辣椒", "circuit": "mạch điện 电路", "clay": "đất sét 黏土",
    "coffee": "cà phê 咖啡", "compass": "la bàn 指南针", "constellation": "star chòm sao 星座", "contour": "map đường đồng mức 等高线",
    "corner": "góc 角", "cosmos": "space vũ trụ 宇宙", "crayon": "bút sáp màu 蜡笔", "crest": "shield huy hiệu khiên 徽章 盾",
    "cross-stitch": "thêu chữ thập 十字绣", "crossfade": "gradient chuyển màu 渐变", "cumulus": "cloud mây 云", "dagger": "knife dao găm 匕首",
    "deco": "trang trí 装饰艺术", "denim": "jeans vải bò quần bò 牛仔布", "dolphin": "cá heo 海豚", "dot-matrix": "ma trận chấm 点阵",
    "dragon": "rồng thìn 龙", "duck": "vịt 鸭子", "echo": "tiếng vang 回声", "eclipse": "moon sun nhật thực nguyệt thực 日食 月食",
    "felt": "vải nỉ 毛毡", "fiesta": "party lễ hội 节日", "first-aid": "cứu thương sơ cứu 急救", "fishbone": "xương cá 鱼骨",
    "fleuron": "flower hoa văn 花饰", "foam-finger": "hand ngón tay xốp 泡沫手指", "gelato": "ice cream kem 冰淇淋",
    "gingerbread": "cookie christmas bánh gừng giáng sinh 姜饼 圣诞", "glacier": "ice sông băng 冰川", "graffiti": "spray phun sơn 涂鸦",
    "hazard": "warning cảnh báo nguy hiểm 警告 危险", "hollow": "rỗng 空心", "honeycomb": "bee tổ ong 蜂巢", "hypno": "spiral thôi miên xoáy 催眠",
    "ivory-keys": "piano phím đàn 钢琴 琴键", "jade": "green ngọc bích xanh lá 玉 翡翠", "jigsaw": "puzzle xếp hình ghép hình 拼图",
    "kintsugi": "gold gốm hàn vàng 金缮", "leather": "da thuộc 皮革", "leopard": "báo da báo 豹纹 豹", "lipstick": "son môi 口红",
    "low-poly": "đa giác 低多边形", "lumber": "wood gỗ 木材", "marble": "stone đá cẩm thạch 大理石", "marching-ants": "ant kiến nét đứt 蚂蚁线",
    "marquee": "light bảng đèn 跑马灯", "meadow": "grass flower đồng cỏ 草地", "mercury": "thủy ngân 水银", "monoline": "một nét 单线",
    "mosaic": "tile khảm 马赛克", "neon": "light đèn 霓虹灯", "newsprint": "newspaper báo giấy 报纸", "nib": "pen ngòi bút 钢笔尖",
    "north-pole": "christmas candy cane bắc cực giáng sinh 北极 圣诞", "notch": "khía 缺口", "one-bit": "đen trắng 黑白",
    "painter": "brush họa sĩ cọ vẽ 画家 画笔", "paper-clip": "kẹp giấy 回形针", "party": "tiệc 派对", "pebble": "stone sỏi 鹅卵石",
    "pencil-case": "pencil hộp bút bút chì 铅笔盒 铅笔", "perforated": "đục lỗ 打孔", "petal": "flower cánh hoa 花瓣",
    "pharaoh": "egypt ai cập 法老 埃及", "phosphor": "green terminal lân quang 磷光", "plaid": "kẻ ca rô 格子", "playing-card": "poker lá bài 扑克牌",
    "pop-art": "comic truyện tranh 波普艺术", "porcelain": "china gốm sứ 瓷器 青花瓷", "push-button": "nút bấm 按钮", "quill": "feather bút lông 羽毛笔",
    "quilt": "chăn chần bông 拼布 被子", "ramen": "noodle mì 拉面", "raven": "crow bird quạ chim 乌鸦", "red-cyan": "3d đỏ xanh 红青",
    "reef": "coral san hô rạn 珊瑚礁", "riso": "in 印刷", "rivet": "metal đinh tán 铆钉", "robot": "người máy 机器人",
    "rockstar": "guitar music ngôi sao nhạc rock 摇滚 吉他", "rope": "dây thừng 绳子", "shark": "cá mập 鲨鱼", "skeleton-key": "chìa khóa 钥匙",
    "sketch": "drawing phác thảo 素描", "slab": "tấm phiến 石板", "spooky": "ghost halloween ma 幽灵 万圣节", "sprinkles": "donut kẹo cốm 糖针",
    "squiggle": "nguệch ngoạc 波浪线", "staircase": "stairs cầu thang 楼梯", "stencil": "khuôn tô 模板", "strawberry": "fruit dâu tây 草莓",
    "sumi": "ink brush mực tàu thư pháp 水墨", "t-rex": "dinosaur khủng long 霸王龙 恐龙", "tailor": "sewing thợ may 裁缝",
    "takeoff": "plane máy bay cất cánh 起飞 飞机", "tangram": "xếp hình 七巧板", "terrazzo": "đá mài 水磨石",
    "thunder": "lightning sấm sét 雷 闪电", "toolbox": "tool hộp dụng cụ 工具箱", "treasure-map": "pirate bản đồ kho báu cướp biển 藏宝图",
    "triad": "bộ ba 三", "trident": "đinh ba 三叉戟", "tulip": "flower hoa uất kim hương 郁金香 花", "turntable": "vinyl music đĩa than 唱机",
    "typewriter": "máy đánh chữ 打字机", "umbrella": "rain ô dù 雨伞", "watercolor": "màu nước 水彩", "watermelon": "fruit dưa hấu 西瓜",
    "white-glove": "hand găng tay trắng 白手套", "wizard": "magic phù thủy phép thuật 巫师 魔法", "woodcut": "khắc gỗ 木刻", "x-ray": "bone x quang xương 光片 骨头",
  ]
}
