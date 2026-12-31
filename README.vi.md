<a id="readme-top"></a>
<div align="center">
  <img src="docs/images/icon.png" alt="Biểu tượng Cat Cursor" width="96" height="96">
  <h1>Cat Cursor</h1>
  <p>Bạn nhỏ chạy theo con trỏ chuột, hoặc tự sống cuộc đời của mình trên màn hình. Dành cho macOS, có thêm bản thử nghiệm cho Windows.</p>
  <p>
    <a href="https://github.com/sonth87/CatCursor/releases/latest"><img alt="Bản mới nhất" src="https://img.shields.io/github/v/release/sonth87/CatCursor?color=21564d&amp;label=download"></a>
    <a href="https://github.com/sonth87/CatCursor/actions/workflows/macos.yml"><img alt="Tình trạng bản dựng macOS" src="https://github.com/sonth87/CatCursor/actions/workflows/macos.yml/badge.svg?branch=main"></a>
    <img alt="macOS 14 trở lên" src="https://img.shields.io/badge/macOS-14%2B-353535?logo=apple">
    <img alt="Windows 10 trở lên, bản thử nghiệm" src="https://img.shields.io/badge/Windows-beta-0078d4">
    <a href="#giấy-phép"><img alt="Mã nguồn ứng dụng theo giấy phép MIT" src="https://img.shields.io/badge/app_code-MIT-d79626"></a>
  </p>
  <p>
    <strong><a href="https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-macOS-universal.dmg">Tải cho Mac ↓</a></strong>
    · <strong><a href="https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-Windows-x64-setup.exe">Bản thử nghiệm cho Windows ↓</a></strong>
    · <a href="README.md">English</a>
    · <a href="README.zh-CN.md">简体中文</a>
    · <a href="CHANGELOG.md">Có gì mới</a>
    · <a href="https://github.com/sonth87/CatCursor/issues/new?template=bug.yml">Báo lỗi</a>
    · <a href="https://github.com/sonth87/CatCursor/issues/new?template=idea.yml">Góp ý tính năng</a>
  </p>
  <img src="docs/images/demo.gif" width="880" alt="Mèo mướp cam kêu meo, mèo đen đuổi theo con trỏ và vồ khi bạn bấm chuột.">
</div>

<details>
  <summary>Mục lục</summary>
  <ol>
    <li><a href="#giới-thiệu">Giới thiệu</a></li>
    <li><a href="#cuộc-sống-riêng">Cuộc sống riêng</a></li>
    <li><a href="#cài-đặt">Cài đặt</a></li>
    <li><a href="#cách-dùng">Cách dùng</a></li>
    <li><a href="#tự-dựng-từ-mã-nguồn">Tự dựng từ mã nguồn</a></li>
    <li><a href="#kế-hoạch">Kế hoạch</a></li>
    <li><a href="#đóng-góp">Đóng góp</a></li>
    <li><a href="#giấy-phép">Giấy phép</a></li>
    <li><a href="#liên-hệ">Liên hệ</a></li>
    <li><a href="#lời-cảm-ơn">Lời cảm ơn</a></li>
  </ol>
</details>

## Giới thiệu

Cat Cursor nằm trên thanh menu của Mac, hoặc ở khay hệ thống trên Windows. Di chuột chậm thì bạn nhỏ đi dạo, vẩy chuột thật nhanh thì nó đuổi theo, còn kéo cửa sổ thì nó giơ chân bám lấy. Lớp hiển thị trong suốt nên bạn vẫn bấm và thả vào ứng dụng bên dưới như thường.

<img src="docs/images/animals.png" width="880" alt="Mười lăm bạn nhỏ, trong đó có chuột hamster, trâu, hổ, mèo, rồng, rắn, kỳ lân và cua.">

- **Ba cách cư xử**: đi theo chuột, [chỉ đuổi khi chuột ở gần, hoặc lang thang trên màn hình](#cuộc-sống-riêng) và mặc kệ con chuột.
- **54 mẫu**: mười hai con giáp cùng họ hàng, mèo, chó, cua, bạch tuộc và mười phương tiện, trong đó có tàu Titanic. Cứ để yên một lúc là tàu sẽ gặp tảng băng trôi. Mỗi mẫu có dáng đi và tiếng riêng.
- **Phụ kiện**: quả quýt, chú vịt con, mũ, kính, đèn hú trên nóc xe và nhiều món khác.
- **7 hiệu ứng dưới chân**: dải sáng, sấm sét, lửa, băng, động đất, bóng tối và bụi sao, chỉnh được từ thưa đến dày.
- **Kitty**, **Toe Beans** và **Boop**, một chú mèo đen và hai bàn chân, mỗi bộ đủ 23 con trỏ, cùng **171 bộ nữa** từ [Fletch](https://github.com/dttdrv/fletch) và các hình cơ bản đủ màu, thay cho mũi tên hệ thống.
- **22 hiệu ứng khi click**: gợn sóng, nứt đất, tia sáng, dải lụa xoáy, lá phong, cành cây, trái tim, pháo giấy...
- **Xưởng tùy chỉnh**: đổi bộ lông, mắt, tai, đuôi, phụ kiện và bong bóng thoại, hoặc tạo bộ lông ngẫu nhiên rồi giữ lại những bộ bạn thích.

Ý tưởng, những chú mèo gốc và bộ máy chuyển động là của [@bitan_builds](https://x.com/bitan_builds) và trang [Cat cursor playground](https://cat-cursor-xi.vercel.app/#play).

**Công nghệ**: Swift, AppKit, SwiftUI và WebKit trên Mac, Rust và Tauri trên Windows, cả hai cùng dùng Canvas.

## Cuộc sống riêng

Mới có ở bản 3.0. Bạn chọn ngay trong menu cách bạn nhỏ cư xử với con trỏ chuột.

<img src="docs/images/roam.gif" width="880" alt="Chó corgi, hổ con và gà con chạy theo cuộn len qua bờ ao, còn mèo Xiêm chơi với chuột đồ chơi cạnh tháp mèo.">

**Lang thang.** Bạn nhỏ mặc kệ con chuột và sống cuộc đời của mình. Mèo rình mồi, nhồi bột rồi leo tháp, chó đào đất và tha bóng về, gà tắm cát, còn tàu Titanic vẫn gặp tảng băng của nó. Không có kịch bản nào cả: việc tiếp theo tùy vào tính cách, sức lực và những con đang ở quanh.

**Đuổi khi ở gần.** Bạn nhỏ vẫn sống như vậy, cho đến khi thấy chuột động đậy ở gần thì đuổi theo. Chuột chạy nhanh và ra xa thì nó mất dấu, rồi quay về việc đang làm.

- **Cùng lúc tối đa sáu con.** Bấm **+** trên một con vật để thả nó ra cùng. Chúng chào nhau, vật nhau, rượt nhau và kéo co.
- **Sáu tính cách**: lười, tinh nghịch, tò mò, nhút nhát, tình cảm và khó tính.
- **52 món đồ để bày ra**, từ bát ăn, ổ nằm, thùng giấy đến ao nước, đống lửa trại và chuột đồ chơi chạy loạng choạng theo hình số 8. Ứng dụng chỉ đưa ra món mà những con đang ở ngoài dùng được. Kéo để dời chỗ, món nào lăn được thì ném được.
- **Bàn tay của bạn.** Kéo để xách lên, vung tay để ném, bấm để vuốt ve, bấm chuột phải để cho về. Nếu thấy vướng, hãy bật **Bấm xuyên qua chúng**.
- **Cuộn len** trong menu làm cả đám chạy theo.

### Trên Dock hoặc thanh taskbar

<img src="docs/images/dock.gif" width="880" alt="Chó corgi, gà con, mèo Xiêm và hổ con đi lại, chơi đùa trên mép thanh ở đáy màn hình, trên đó có ao nước và tháp mèo.">

Mới có ở bản 3.1. Nếu không muốn chúng chạy khắp màn hình, bạn có thể cho chúng ở riêng trên mép Dock, hoặc mép thanh taskbar trên Windows. Chúng đi qua đi lại ở đó, vẫn chơi, ngủ và gặp nhau như thường. Đồ đạc xếp thành hàng và chỉ dời ngang, thứ gì bạn thả tay ra sẽ rơi xuống đấy.

Để đổi, chọn **Lang thang** hoặc **Đuổi khi ở gần** rồi bấm một trong hai biểu tượng nhỏ bên cạnh: màn hình tô kín là chạy khắp nơi, một vạch ở đáy là chỉ ở trên mép.

## Cài đặt

### macOS

Một bản tải dùng được cho cả **máy Mac chip Apple và chip Intel, chạy macOS Sonoma 14 trở lên**.

1. Tải file [DMG](https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-macOS-universal.dmg) hoặc [ZIP](https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-macOS-universal.zip).
2. Mở file DMG hoặc giải nén file ZIP, rồi kéo **Cat Cursor.app** vào thư mục **Applications** (Ứng dụng).
3. Mở **Cat Cursor** và tìm khuôn mặt bạn nhỏ trên thanh menu. Ứng dụng không hiện cửa sổ ở Dock.

#### Nếu macOS chỉ hiện nút “Move to Trash”

Lần đầu mở Cat Cursor, macOS sẽ báo không xác minh được ứng dụng và gợi ý **Move to Trash** (Chuyển vào Thùng rác). Ứng dụng không bị hỏng. Bạn chỉ cần làm một lần như sau:

1. Trong thông báo đó, bấm **Done** (Xong), đừng bấm *Move to Trash*.

   <img width="260" alt="Thông báo “Cat Cursor” Not Opened có hai nút Move to Trash và Done, nút Done được khoanh (1)" src="docs/images/macos-not-opened.png">

2. Mở **menu Apple → System Settings → Privacy & Security** (Cài đặt hệ thống → Quyền riêng tư & Bảo mật).
3. Kéo xuống mục **Security** (Bảo mật). Cạnh dòng báo Cat Cursor đã bị chặn, bấm **Open Anyway** (Vẫn mở). Nút này chỉ hiện trong khoảng một giờ. Nếu không thấy, hãy mở lại Cat Cursor một lần rồi quay lại đây.

   <img width="600" alt="System Settings: chọn Privacy & Security ở thanh bên (2), rồi bấm nút Open Anyway cạnh dòng “Cat Cursor” was blocked (3)" src="docs/images/macos-open-anyway.png">

4. Bấm **Open Anyway** lần nữa để xác nhận, rồi nhập mật khẩu máy hoặc dùng Touch ID. Từ đó về sau ứng dụng sẽ mở bình thường.

> **Vì sao phải làm vậy?** Apple chỉ xác minh ứng dụng của người đã đăng ký chương trình Apple Developer có thu phí hằng năm. Cat Cursor là dự án miễn phí làm vì sở thích, và tôi chưa có kinh phí để đăng ký, nên ứng dụng **chưa được ký bằng Developer ID và chưa được Apple công chứng**. Mong bạn thông cảm vì mấy bước phiền phức này. Chỉ làm theo khi bạn tải ứng dụng từ chính trang này và tin tưởng nó. Toàn bộ mã nguồn đều ở đây, bạn cũng có thể [tự dựng ứng dụng](#tự-dựng-từ-mã-nguồn).

### Windows (thử nghiệm)

Dành cho **Windows 10 và 11** 64-bit.

1. Tải [bộ cài](https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-Windows-x64-setup.exe) rồi chạy.
2. Tìm biểu tượng Cat Cursor ở khay hệ thống, có thể nằm sau mũi tên **^**. Bấm vào đó để mở menu, rồi chọn **Tùy chỉnh...** để mở xưởng.

> Bộ cài **chưa được ký**, nên SmartScreen có thể cảnh báo. Nếu bạn tin tưởng bản tải, hãy chọn **More info → Run anyway**. Bản Windows làm được những gì bản Mac làm được, nhưng gần như chưa được thử trên máy thật. Việc thay mũi tên hệ thống được tắt sẵn, bạn bật trong xưởng khi muốn dùng. Nếu ứng dụng bị buộc tắt giữa chừng, mũi tên cũ sẽ trở lại ở lần mở sau. Gặp lỗi thì [báo cho tôi](https://github.com/sonth87/CatCursor/issues) nhé.

<details>
<summary>Kiểm tra file đã tải</summary>

Lưu [SHA256SUMS](https://github.com/sonth87/CatCursor/releases/latest/download/SHA256SUMS) vào cùng thư mục với file tải từ cùng một bản phát hành. Với file DMG, chạy lệnh sau trong Terminal. Nếu bạn tải file ZIP thì thay `dmg` bằng `zip`.

```sh
cd ~/Downloads
grep '  CatCursor-macOS-universal[.]dmg$' SHA256SUMS | shasum -a 256 -c -
```

Kết quả phải kết thúc bằng `OK`. Trên Windows, so kết quả của lệnh PowerShell này với dòng tương ứng trong file:

```powershell
Get-FileHash $HOME\Downloads\CatCursor-Windows-x64-setup.exe
```

Mã kiểm tra chỉ cho biết file còn nguyên vẹn, không xác nhận ai là người phát hành.

</details>

## Cách dùng

<img align="right" width="420" alt="Xưởng tùy chỉnh: một chú mèo đen trên sân khấu, danh sách con vật ở bên trái và phần cài đặt cuộc sống ở bên phải" src="docs/images/settings-vi.png">

Bấm vào **khuôn mặt trên thanh menu → Tùy chỉnh...** để mở xưởng, trên Windows là **biểu tượng ở khay hệ thống → Tùy chỉnh...**. Tại đây bạn chọn mẫu, đổi ngoại hình, chọn cách sống và hiệu ứng dưới chân, chỉnh kích cỡ, khoảng cách và tốc độ. Trang thứ hai là con trỏ và hiệu ứng khi click. Mọi thay đổi được lưu tự động. Bấm **⌃⌥⌘C** trên Mac hoặc **Ctrl+Alt+Shift+C** trên Windows để hiện hoặc ẩn bạn nhỏ.

**Thử một cuộc rượt đuổi.** Kéo **Tốc độ đuổi theo tối đa** sang trái rồi di chuột thật nhanh, bạn nhỏ sẽ chạy đuổi theo. Kéo hết sang phải thì nó bám theo tức thì.

Khi bạn kéo thả, chân của bạn nhỏ bám đúng vào điểm bạn đang giữ. Muốn tắt ứng dụng, chọn **Thoát Cat Cursor** trong menu.

<br clear="right">

<img src="docs/images/pointers.png" width="600" alt="Trang con trỏ: Kitty trên sân khấu cùng 23 hình của bộ, và các bộ khác ở phía dưới">

| Bạn làm | Bạn nhỏ sẽ |
| --- | --- |
| Di chuột chậm rồi nhanh | Đi, chạy rồi phóng; rắn và rồng thì uốn lượn |
| Bấm chuột trái, phải hoặc giữa | Vồ bằng một hoặc hai chân |
| Giữ chuột và kéo | Bám bằng hai chân trước |
| Cuộn | Lăn hoặc đào theo con lăn hay bàn di chuột |
| Chỉnh âm lượng | Lên tiếng: meo, gâu, ụm bò, gầm… |
| Lắc chuột nhẹ hoặc mạnh | Rừ rừ xoay mình, hoặc quay tít rồi ngã |
| Xoay chuột vòng tròn ba bốn vòng | Chóng mặt, mỗi loài một kiểu |
| Mở một ứng dụng khác | Hiện hoạt cảnh chờ trong chốc lát |
| Để yên chuột rồi di lại | Chơi, ngồi xuống, ngủ gật rồi thức dậy |

**Quyền riêng tư.** Mọi thứ có sẵn trong ứng dụng, không cần mạng. Ứng dụng theo dõi vị trí con trỏ, trạng thái nút chuột, thao tác cuộn, khi có ứng dụng được mở, khi âm lượng thay đổi và số lần gõ phím, nhưng không biết bạn gõ phím nào. Ứng dụng không xem nội dung file bạn kéo, không ghi âm, không thu thập chữ bạn gõ và không gửi dữ liệu sử dụng đi đâu.

## Tự dựng từ mã nguồn

**macOS**: cần máy Mac có Xcode 26 trở lên, Swift 6.2 trở lên và bộ công cụ dòng lệnh của Xcode.

```sh
git clone https://github.com/sonth87/CatCursor.git
cd CatCursor
swift test
./scripts/build.sh
open "dist/Cat Cursor.app"
```

Chạy `./scripts/package.sh` để tạo file DMG, ZIP và mã kiểm tra trong `dist/`. Cách chạy các bài kiểm tra phần vẽ có trong [CONTRIBUTING.md](CONTRIBUTING.md).

**Windows**: cần Rust và Node. Các bước nằm trong [windows/README.md](windows/README.md).

## Kế hoạch

- [x] Mười hai con giáp, hiệu ứng dưới chân và xưởng tùy chỉnh
- [x] Bản thử nghiệm đầu tiên cho Windows
- [x] Xưởng tùy chỉnh trên Windows
- [x] Những con vật tự sống trên màn hình, có bạn và đồ dùng riêng
- [x] Bản Windows ngang với bản Mac
- [ ] Bản tải được ký cho cả hai hệ điều hành

Mỗi bản có gì mới: xem [lịch sử phiên bản](CHANGELOG.md) (tiếng Anh).

## Đóng góp

Tôi hoan nghênh những đóng góp nhỏ, tập trung vào một việc. Bạn có thể bắt đầu từ [hướng dẫn phát triển](CONTRIBUTING.md) hoặc [mở một issue](https://github.com/sonth87/CatCursor/issues).

## Giấy phép

Mã nguồn ứng dụng theo [giấy phép MIT](LICENSE). Thiết kế mèo gốc và bộ máy chuyển động được phân phối lại khi đã có sự cho phép và không thuộc giấy phép MIT này. Xem [thông báo về thành phần của bên thứ ba](THIRD_PARTY_NOTICES.md) để biết tác giả và phạm vi.

## Liên hệ

[sonth87](https://github.com/sonth87) · [Báo lỗi và góp ý](https://github.com/sonth87/CatCursor/issues) · [Các bản phát hành](https://github.com/sonth87/CatCursor/releases)

## Lời cảm ơn

- Cảm ơn **[@bitan_builds](https://x.com/bitan_builds)** vì những chú mèo, chuyển động đầy biểu cảm của chúng và trang [playground](https://cat-cursor-xi.vercel.app/#play) đã truyền cảm hứng cho dự án này.
- Cảm ơn **[@dttdrv](https://github.com/dttdrv)** và những người đã vẽ cho [Fletch](https://github.com/dttdrv/fletch) vì các bộ con trỏ chuột. Tác giả của từng bộ được ghi trong [NOTICES.txt](Resources/Pointers/NOTICES.txt).
- README dựa trên [Best-README-Template](https://github.com/othneildrew/Best-README-Template) của [@othneildrew](https://github.com/othneildrew).

<p align="right"><a href="#readme-top">Về đầu trang ↑</a></p>
