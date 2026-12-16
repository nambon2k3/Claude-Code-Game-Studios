# GAME DESIGN DOCUMENT (GDD)

## Dự án: 2D Dark Fantasy Metroidvania

**Tên game:** Chưa chốt  
**Phiên bản tài liệu:** 0.1 – Bản nền tảng  
**Trạng thái:** Draft / Đang phát triển ý tưởng  
**Thể loại:** 2D Dark Fantasy Metroidvania  
**Engine dự kiến:** Godot 4 (chưa khóa chính thức)  
**Đối tượng sử dụng:** Game Designer, Narrative Designer, Level Designer, Artist, Programmer và Claude Code

---

## 0. Cách đọc tài liệu và trạng thái quyết định

Tài liệu này ghi lại định hướng thiết kế hiện tại, không phải mọi chi tiết đều đã được chốt. Để tránh biến ý tưởng thử nghiệm thành yêu cầu bắt buộc, mỗi nội dung được phân loại như sau:

- **CONFIRMED – Đã thống nhất:** Người dùng đã xác nhận rõ trong quá trình phát triển ý tưởng.
- **WORKING DIRECTION – Định hướng hiện tại:** Hướng thiết kế đang được ưu tiên sử dụng để phát triển tiếp, nhưng vẫn có thể điều chỉnh.
- **PROPOSED – Đề xuất:** Phương án minh họa hoặc gợi ý, chưa phải canon.
- **NEEDS REVIEW – Cần quyết định:** Chưa đủ thông tin để thiết kế chi tiết hoặc triển khai.

Khi có mâu thuẫn, quyết định mới nhất được người dùng xác nhận sẽ được ưu tiên. Không tự ý biến nội dung PROPOSED hoặc NEEDS REVIEW thành CONFIRMED.

# 1. Tổng quan sản phẩm

## 1.1 High Concept

Một game **2D Dark Fantasy Metroidvania** trong đó người chơi khám phá một thế giới đang bị biến đổi bởi những cảm xúc tiêu cực của con người. Đằng sau các giáo phái, những phép màu và các vùng đất tha hóa là một thực thể hỗn mang cổ xưa mang tên tạm thời **The Resonance**.

The Resonance từng bị phong ấn. Khi ảnh hưởng của phong ấn suy yếu, nó bắt đầu tiếp xúc với những con người đang đau khổ, trao cho họ sức mạnh mà họ khao khát và cấy một mảnh bản thể vào bên trong họ. Những mảnh bản thể ấy dần hình thành các hiện thân của những cảm xúc khác nhau. Con người nhìn thấy các hiện thân dưới những hình dạng riêng, xem chúng là những vị thần hoặc ác quỷ độc lập rồi xây dựng giáo phái để phụng sự.

Các giáo phái khuếch đại cảm xúc tiêu cực trong cộng đồng. Khi cảm xúc được đẩy đến cực hạn, chúng tạo ra năng lượng mà các hiện thân có thể hấp thụ và truyền về bản thể gốc. Một vùng đất bị chi phối lâu ngày sẽ biến đổi cả xã hội, sinh vật, kiến trúc và quy luật môi trường theo cảm xúc chủ đạo.

Người chơi đi qua những vùng đất ấy, khám phá sự thật về các giáo phái và The Resonance, đối đầu với những kẻ đã nhận sức mạnh, đồng thời tìm cách ngăn thảm họa lan rộng.

**Lưu ý:** Tên The Resonance là tên làm việc. Tên game, tên nhân vật chính và mục tiêu cuối cùng của nhân vật chính chưa được chốt.

## 1.2 Thể loại và trải nghiệm

- **Thể loại chính:** Metroidvania 2D.
- **Tông màu:** Dark Fantasy, bí ẩn, bi kịch, có yếu tố kinh dị siêu nhiên.
- **Trải nghiệm trọng tâm:** Khám phá thế giới liên kết, mở khóa năng lực, chiến đấu có chiều sâu, khám phá lore qua môi trường và nhân vật.
- **Cấu trúc chơi:** Một thế giới lớn gồm nhiều khu vực kết nối với nhau; người chơi quay lại các khu vực cũ khi có năng lực mới.
- **Chế độ chơi:** Single-player là định hướng dự kiến, cần xác nhận.

## 1.3 Định hướng nền tảng và công nghệ

- **Engine dự kiến:** Godot 4.
- **Góc nhìn:** 2D side-scrolling.
- **Nền tảng phát hành:** Chưa quyết định.
- **Độ phân giải, tỉ lệ khung hình và yêu cầu hiệu năng:** Chưa quyết định.
- **Cách sản xuất art:** Định hướng ưu tiên asset nhân vật/môi trường được thiết kế có chủ đích; các hiệu ứng chiến đấu, projectile, particle, shader và camera có thể được hỗ trợ bằng code khi phù hợp.

# 2. Tầm nhìn và nguyên tắc thiết kế

## 2.1 Player Fantasy

Người chơi là một cá nhân bước vào những vùng đất nơi nỗi đau của con người đã bị biến thành một hệ thống quyền lực. Họ không chỉ chiến đấu với quái vật, mà còn đối mặt với những con người từng được cứu giúp, từng có niềm tin và từng có lý do chính đáng để tìm đến sức mạnh.

Cảm giác mong muốn:

- Khám phá một thế giới cổ xưa, nguy hiểm và có lịch sử.
- Từ yếu thế dần trở nên thành thạo nhờ kỹ năng của người chơi và năng lực nhân vật.
- Đọc được ý đồ của kẻ địch, né tránh và phản công bằng combat có nhịp điệu.
- Tìm ra mối liên hệ giữa những hiện tượng tưởng như riêng biệt.
- Cảm nhận rằng mỗi vùng đất là một bi kịch xã hội, không chỉ là một biome có màu sắc khác nhau.

## 2.2 Gameplay Pillars

### Pillar 1 – Interconnected Exploration

Thế giới phải được thiết kế như một mạng lưới khu vực có kết nối, shortcut, cổng khóa, bí mật và lối đi có thể mở lại. Khả năng khám phá của người chơi tăng lên khi nhận được năng lực mới.

### Pillar 2 – Responsive, High-Impact Combat

Combat cần phản hồi rõ ràng và có trọng lượng. Đòn đánh phải truyền tải được lực thông qua animation, hit reaction, âm thanh, hit-stop, camera và VFX. Hiệu ứng không được che mất vị trí nhân vật hoặc tín hiệu nguy hiểm.

### Pillar 3 – Emotion Shapes the World

Cảm xúc chi phối phải ảnh hưởng đến nhiều lớp thiết kế cùng lúc: câu chuyện, xã hội, hình ảnh, enemy behavior, môi trường và cơ chế level. Mỗi khu vực cần có bản sắc riêng dựa trên cảm xúc đó.

### Pillar 4 – Human Tragedy Behind the Monsters

Nhiều kẻ thù và Boss từng là con người có nỗi đau, niềm tin và động cơ. Không phải mọi người theo giáo phái đều biết họ đang phục vụ một thực thể hỗn mang.

### Pillar 5 – Discover, Don’t Over-Explain

Người chơi khám phá lore qua môi trường, NPC, vật phẩm, kiến trúc, nghi lễ và hành vi của kẻ địch. Hạn chế giải thích toàn bộ thế giới bằng một đoạn hội thoại dài.

## 2.3 Nguyên tắc không thỏa hiệp

- Cảm xúc tiêu cực là một phần tự nhiên của con người; bản thân cảm xúc không mặc định là xấu.
- Bi kịch của một vùng đất phải có nguyên nhân lịch sử/xã hội, không chỉ do phép thuật xuất hiện đột ngột.
- Giáo phái cần có niềm tin và lý do tồn tại; không phải tất cả đều biết sự thật về The Resonance.
- Mỗi vùng đất cần tạo khác biệt trong gameplay, không chỉ khác palette hoặc bộ enemy.
- Combat phải dễ đọc: hiệu ứng đẹp không được làm giảm khả năng nhận biết hitbox, telegraph và trạng thái nhân vật.

# 3. Cốt lõi thế giới và premise cốt truyện

## 3.1 The Resonance – Thực thể hỗn mang

**WORKING DIRECTION**

The Resonance là một thực thể hỗn mang cổ xưa, từng bị phong ấn. Nó không phải một vị thần nhân cách hóa một cảm xúc cụ thể. Nó là một bản thể duy nhất có khả năng phân tách những mảnh bản thể của mình thành nhiều hiện thân.

Khi phong ấn suy yếu, The Resonance bắt đầu tác động đến thế giới thông qua giấc mơ, ảo ảnh, tiếng thì thầm và những lần tiếp xúc với người đang ở trong trạng thái cảm xúc cực đoan.

Các điểm đang được định hướng:

- Nó tìm đến những người mang nỗi đau, sợ hãi, phẫn nộ, mất mát, tham lam hoặc những cảm xúc tiêu cực mạnh.
- Nó trao cho họ thứ họ mong muốn: sức mạnh, khả năng trả thù, níu giữ người đã mất, kiểm soát, bảo vệ bản thân hoặc thoát khỏi đau đớn.
- Mỗi lần ban sức mạnh, nó cấy một mảnh bản thể vào vật chủ.
- Mảnh bản thể dần khuếch đại cảm xúc tương ứng và có thể khiến vật chủ tha hóa.
- Những mảnh bản thể có thể biểu hiện như các hiện thân riêng biệt. Chúng có xu hướng hình thành ý chí, mục tiêu và cách hành động riêng, dù cùng bắt nguồn từ một thực thể.

**Chưa chốt:** The Resonance có ý thức và chủ đích thao túng con người hay chỉ là một thực thể không hiểu thiện ác, hành động theo bản năng tồn tại và hấp thụ cảm xúc.

## 3.2 Các hiện thân cảm xúc – Manifestations

Mỗi hiện thân là một phần bản thể của The Resonance gắn với một nhóm cảm xúc. Người tiếp xúc với chúng có thể nhìn thấy hình dạng khác nhau và diễn giải chúng thành những vị thần hoặc ác quỷ riêng biệt.

Danh sách dưới đây là **đề xuất ban đầu**, chưa phải danh sách cuối cùng:

| Hiện thân | Cảm xúc chủ đạo | Biểu hiện tha hóa có thể có |
|---|---|---|
| Wrath | Phẫn nộ, thù hận | Bạo lực, mất kiểm soát, không phân biệt bạn và thù |
| Grief | Đau buồn, mất mát | Ám ảnh quá khứ, không chấp nhận chia ly |
| Fear | Sợ hãi, bất an | Nghi kỵ, hoang tưởng, phục tùng để được an toàn |
| Greed | Tham lam, chiếm hữu | Muốn sở hữu, tích lũy và kiểm soát mọi thứ |
| Despair | Tuyệt vọng, bất lực | Đánh mất ý chí, từ bỏ hy vọng và hành động |
| Envy | Đố kỵ, mặc cảm | Muốn chiếm lấy cuộc đời hoặc vị trí của người khác |
| Pride | Kiêu ngạo, tự tôn cực đoan | Không chấp nhận giới hạn, yếu đuối hoặc sai lầm |

Một hiện thân không nhất thiết chỉ có một cảm xúc phụ trợ. Có thể tồn tại các nhánh, biến thể hoặc vật chủ có cảm xúc pha trộn.

## 3.3 Giáo phái – Cults

Các giáo phái hình thành sau những lần con người tiếp xúc với các hiện thân.

Chuỗi hình thành dự kiến:

1. Một người đang chịu tổn thương gặp hiện tượng siêu nhiên trong giấc mơ, ảo ảnh hoặc một biến cố.
2. Người đó nhận được một phép màu hoặc sức mạnh có thật.
3. Họ kể lại trải nghiệm và tìm đến những người có hoàn cảnh tương tự.
4. Nhóm người hình thành niềm tin, nghi thức và cách diễn giải riêng về thực thể họ nhìn thấy.
5. Tín đồ mới tìm kiếm sự ban phước; một số người trở thành vật chủ hoặc vật dẫn.
6. Giáo phái phát triển thành một tổ chức có ảnh hưởng đến xã hội và lãnh thổ.

Các giáo phái không nhất thiết biết mình đang thờ những hiện thân của cùng một bản thể. Mỗi nhóm có thể tin rằng vị thần của mình là duy nhất và xem các giáo phái khác là dị giáo.

**NEEDS REVIEW:** Có hay không một giáo phái đầu tiên đóng vai trò truyền bá nguồn tín ngưỡng ban đầu. Tên “The First Choir” từng được đề xuất nhưng chưa được xác nhận.

## 3.4 Emotional Corruption – Sự tha hóa cảm xúc

Một vùng đất không bị biến đổi chỉ vì có giáo phái xuất hiện. Cần có ba yếu tố tương tác:

- **The Wound – Vết thương:** Bi kịch, xung đột, bất công, mất mát hoặc nỗi sợ đã tồn tại trong cộng đồng.
- **The Cult – Giáo phái:** Tổ chức khai thác những cảm xúc ấy, tuyên truyền, tuyển mộ và thực hiện nghi lễ.
- **The Manifestation – Hiện thân:** Mảnh bản thể siêu nhiên khuếch đại cảm xúc và khiến ảnh hưởng lan ra môi trường.

Ba yếu tố này giúp vùng đất biến đổi có nguyên nhân và lịch sử cụ thể.

## 3.5 Emotional Energy – Năng lượng cảm xúc

The Resonance không hấp thụ mọi cảm xúc ở mức bình thường. Cơ chế dự kiến là:

1. Cảm xúc tiêu cực vốn tồn tại trong con người.
2. Giáo phái và hiện thân khuếch đại cảm xúc ấy đến mức cực đoan.
3. Cảm xúc vượt qua một ngưỡng cộng hưởng, tạo ra năng lượng siêu nhiên.
4. Nghi lễ, vật dẫn và các địa điểm cộng hưởng tập trung năng lượng.
5. Hiện thân hấp thụ năng lượng; một phần được truyền về bản thể gốc.

Năng lượng không nhất thiết đến từ bạo lực hay cái chết. Một người có thể tạo ra năng lượng khi bị ám ảnh, ghen tị, sợ hãi hoặc đau buồn kéo dài, kể cả khi họ không trực tiếp làm hại người khác.

The Resonance có lợi ích khi duy trì xã hội đủ sống để tiếp tục sản sinh cảm xúc. Vì vậy, một vùng đất bị chi phối không nhất thiết trở thành nơi hoang tàn; nó có thể vẫn có chính quyền, kinh tế, sinh hoạt và trật tự bề ngoài.

**NEEDS REVIEW:** Quy luật định lượng/giới hạn của năng lượng, cách năng lượng được lưu trữ và điều kiện cụ thể để một vùng đất trở thành Emotional Domain.

## 3.6 Các giai đoạn tha hóa của vật chủ

Mô hình ba giai đoạn đang được đề xuất:

- **The Gift:** Vật chủ nhận sức mạnh và vẫn giữ được quyền kiểm soát. Phép màu có tác dụng thật, khiến họ tin rằng mình được cứu.
- **The Resonance:** Cảm xúc tương ứng ngày càng mạnh; suy nghĩ, ký ức và hành vi bị ảnh hưởng. Mỗi lần dùng sức mạnh có thể làm mảnh bản thể bám sâu hơn.
- **The Manifestation:** Vật chủ bị cảm xúc chi phối gần như hoàn toàn và cơ thể biến đổi. Một phần ý thức cũ có thể vẫn tồn tại.

Không phải mọi vật chủ đều nhất thiết đi đến giai đoạn cuối. Có thể có người chống cự, người sử dụng sức mạnh có kiểm soát hoặc người bị tha hóa không hoàn toàn.

# 4. Cấu trúc thế giới và vùng đất

## 4.1 Nguyên tắc thiết kế vùng đất

Mỗi vùng đất (Region) cần có:

1. Một lịch sử hoặc vết thương xã hội cụ thể.
2. Một cảm xúc chủ đạo, nhưng không nhất thiết chỉ có duy nhất một cảm xúc.
3. Một giáo phái hoặc thế lực khai thác cảm xúc đó.
4. Một hiện thân có ảnh hưởng siêu nhiên.
5. Một bản sắc môi trường dễ nhận biết.
6. Một cơ chế gameplay phản ánh cảm xúc.
7. Các enemy, NPC, nhiệm vụ và Boss gắn với lịch sử nơi đó.
8. Một lý do khiến người chơi phải đến và khám phá khu vực.
9. Kết nối với ít nhất một phần khác của thế giới Metroidvania.

## 4.2 Các vùng đất minh họa

Tên và chủ đề sau đây chỉ là ví dụ để minh họa hệ thống. Chưa có vùng đất nào được xác nhận là canon.

| Tên làm việc | Cảm xúc | Hướng bối cảnh | Ý tưởng gameplay |
|---|---|---|---|
| Crimson Expanse | Wrath | Vùng chiến trường và thành trì bị xung đột kéo dài | Địch phản ứng hung hãn; chiến đấu có thể làm tình hình leo thang |
| Weeping Hollow | Grief | Thành phố mất dân, đền tưởng niệm, sương mù và ký ức | Quá khứ/hiện tại chồng lấn; ký ức tạo lối đi hoặc ảo ảnh |
| Pale Sanctuary | Fear | Pháo đài, khu định cư sống trong kiểm soát và bất an | Tầm nhìn hạn chế, đánh lừa nhận thức, nguy hiểm ngoài vùng sáng |
| Gilded Abyss | Greed | Khu mỏ, kho báu, cung điện và tầng lớp bất bình đẳng | Phần thưởng có đánh đổi; vật thể bị chiếm hữu hoặc khóa bởi tài nguyên |
| Hollow Reach | Despair | Khu vực suy tàn, cạn kiệt ánh sáng và sinh lực | Áp lực tài nguyên, môi trường bào mòn, cơ chế phục hồi bị hạn chế |

Không cần ép mọi cảm xúc phải có một khu vực riêng. Số lượng region cuối cùng sẽ phụ thuộc vào quy mô game và khả năng sản xuất.

## 4.3 World Connectivity – Kết nối Metroidvania

Thế giới cần được xây dựng thành một mạng lưới, không phải một chuỗi màn chơi tuyến tính tách biệt.

Các yếu tố cần có:

- Lối đi chính và lối đi phụ.
- Shortcut mở từ hai phía hoặc kết nối các khu vực.
- Chướng ngại cần năng lực chuyên biệt.
- Bí mật, vật phẩm và lore ẩn.
- Điểm nghỉ/checkpoint.
- Các tuyến đường có thể tiếp cận sớm hoặc muộn tùy năng lực.
- Khả năng quay lại khu vực cũ sau khi mở khóa kỹ năng mới.

**NEEDS REVIEW:** World map, thứ tự vùng đất, độ tuyến tính, số lượng region và cấu trúc phân nhánh.

# 5. Nhân vật và kẻ địch

## 5.1 Nhân vật chính

**NEEDS REVIEW – Chưa thiết kế.**

Các câu hỏi còn mở:

- Nhân vật chính là ai và đến từ đâu?
- Họ có liên quan gì đến The Resonance hoặc các giáo phái?
- Động cơ ban đầu là gì?
- Vì sao họ có thể chống lại sự cộng hưởng?
- Họ chiến đấu bằng vũ khí, năng lực hay kết hợp cả hai?
- Hành trình cá nhân của họ thay đổi ra sao?

Không mặc định nhân vật chính là “người được chọn” hoặc miễn nhiễm tuyệt đối với The Resonance khi chưa có quyết định.

## 5.2 Phân loại Enemy

Các nhóm enemy dự kiến:

- **Ordinary Hostiles:** Sinh vật bản địa hoặc con người bị biến đổi nhẹ.
- **Cultists:** Tín đồ có kỹ năng, vũ khí và hành vi chiến đấu phản ánh giáo lý.
- **Blessed Hosts:** Vật chủ được ban sức mạnh, có khả năng siêu nhiên và mức tha hóa cao.
- **Corrupted Creatures:** Động vật/sinh vật bị ảnh hưởng bởi cảm xúc của vùng đất.
- **Elite Enemies:** Kẻ địch tinh nhuệ với bộ hành vi hoặc cơ chế riêng.
- **Bosses:** Nhân vật quan trọng, thủ lĩnh giáo phái, vật chủ cấp cao hoặc hiện thân.

Mỗi enemy cần định nghĩa: vai trò chiến đấu, tầm tấn công, telegraph, điểm yếu, phản ứng khi trúng đòn, phần thưởng và mối liên hệ với vùng đất.

## 5.3 Boss Design Principles

Boss cần kết nối ba lớp:

- **Narrative:** Boss là ai, đã trải qua điều gì, vì sao trở thành đối thủ?
- **Emotion:** Cảm xúc nào chi phối và thể hiện trong hành vi?
- **Gameplay:** Người chơi phải học, né, phản công hoặc thích nghi với cơ chế nào?

Nguyên tắc:

- Mỗi Boss có silhouette và ngôn ngữ chuyển động riêng.
- Telegraph phải đọc được và có thời gian phản ứng hợp lý.
- Phase change cần thể hiện sự thay đổi chiến thuật, không chỉ tăng tốc độ hoặc damage.
- VFX không che các tín hiệu nguy hiểm.
- Độ khó đến từ học pattern và thực hiện chính xác, không chỉ tăng máu.
- Chiến thắng Boss nên thay đổi thế giới, mở đường, cung cấp năng lực hoặc làm rõ câu chuyện.

Danh sách Boss, thứ tự và cơ chế cụ thể chưa được chốt.

# 6. Gameplay

## 6.1 Core Gameplay Loop

Vòng lặp cơ bản dự kiến:

1. Khám phá một khu vực mới.
2. Gặp địa hình, enemy, NPC, bí mật và dấu vết lore.
3. Chiến đấu hoặc vượt qua thử thách môi trường.
4. Tìm checkpoint, shortcut, vật phẩm hoặc nâng cấp.
5. Đối đầu mini-boss/Boss hoặc hoàn thành một mục tiêu khu vực.
6. Nhận năng lực, thông tin hoặc quyền truy cập mới.
7. Dùng thứ vừa nhận để mở rộng khả năng khám phá khu vực hiện tại hoặc quay lại vùng cũ.

## 6.2 Movement

Các hành động nền tảng dự kiến cho một game Metroidvania 2D:

- Di chuyển trái/phải.
- Nhảy và điều khiển trên không.
- Rơi và xử lý va chạm.
- Leo/tương tác với bề mặt nếu thiết kế yêu cầu.
- Né tránh hoặc dash nếu được xác nhận.
- Các năng lực di chuyển mở khóa theo tiến trình.

Chưa xác định số lần nhảy, thời gian dash, tốc độ, độ cao nhảy hoặc bộ kỹ năng cuối cùng. Những thông số này cần được xác định qua prototype và playtest.

## 6.3 Combat

**WORKING DIRECTION:** Combat cần năng động, có phản hồi mạnh và giữ được độ rõ ràng trong nhịp độ cao.

Các thành phần cần thiết kế:

- Bộ tấn công cơ bản.
- Chuỗi combo và điều kiện nối đòn.
- Phản ứng khi trúng đòn.
- Né tránh/phòng thủ nếu có.
- Kỹ năng đặc biệt.
- Projectile và đòn tấn công tầm xa nếu phù hợp.
- Hitbox/hurtbox.
- Knockback, hit-stop, hit flash và camera shake.
- Quy tắc cancel giữa các trạng thái.
- Enemy telegraph và recovery window.

Không khóa trước số lượng combo, loại vũ khí hoặc hệ thống resource cho đến khi có thiết kế nhân vật chính.

## 6.4 Exploration và Ability Gating

Năng lực mới vừa là phần thưởng chiến đấu, vừa là chìa khóa mở rộng không gian khám phá.

Mỗi cổng năng lực cần:

- Có tín hiệu trực quan đủ rõ để người chơi nhận ra.
- Có thể được ghi nhớ trên bản đồ hoặc qua UI.
- Có ít nhất một lần giới thiệu cơ chế trước khi yêu cầu sử dụng phức tạp.
- Tránh yêu cầu một năng lực mà người chơi chưa có, trừ khi đó là bí mật tùy chọn có chủ đích.

## 6.5 Checkpoint, Death và Save

**NEEDS REVIEW:** Chưa quyết định hình phạt khi chết, cách hồi sinh, việc giữ/mất tài nguyên, số lượng checkpoint và hệ thống lưu.

Các tiêu chí thiết kế:

- Hạn chế việc mất tiến trình không cần thiết.
- Đảm bảo quay lại Boss không gây thời gian chạy lại quá dài.
- Checkpoint phải hỗ trợ nhịp khám phá và tạo mốc an toàn hợp lý.
- Save phải ổn định, tránh mất dữ liệu và hỗ trợ lưu tiến trình vùng đất/Boss/ability.

## 6.6 Reward Design

Phần thưởng có thể gồm:

- Năng lực di chuyển.
- Năng lực chiến đấu.
- Nâng cấp chỉ số.
- Vật phẩm hồi phục hoặc tài nguyên.
- Lore, ký ức, nhật ký và vật phẩm sưu tầm.
- Shortcut hoặc quyền truy cập vùng mới.

Mỗi phần thưởng quan trọng cần trả lời: người chơi nhận được gì, nó thay đổi lựa chọn gameplay nào, và tại sao phần thưởng đó xứng đáng với thử thách.

# 7. Narrative Delivery – Cách kể chuyện

Câu chuyện nên được chia thành nhiều lớp:

- **Main Story:** Bí ẩn về The Resonance, các hiện thân, sự lan rộng của các giáo phái và mục tiêu của nhân vật chính.
- **Regional Stories:** Bi kịch và lịch sử riêng của từng vùng đất.
- **Character Stories:** Hành trình của NPC, thủ lĩnh, vật chủ và Boss.
- **Environmental Storytelling:** Kiến trúc, xác tích, tranh tường, vật thể, nghi lễ và thay đổi môi trường.
- **Item Lore:** Mô tả vật phẩm, ghi chép, thư từ và di vật.

Không nên giải thích tất cả ngay từ đầu. Người chơi cần có thể hiểu mục tiêu gần trước khi hiểu toàn bộ bản chất của thế giới.

# 8. Art Direction và Audio Direction

## 8.1 Art Direction

**WORKING DIRECTION**

- Dark Fantasy với cảm giác cổ xưa, u ám và có chiều sâu.
- Ưu tiên silhouette nhân vật rõ ràng.
- Định hướng hand-drawn/ink-like, nét viền và hình khối có chủ đích.
- Kiến trúc, trang phục và props phải phản ánh lịch sử, văn hóa và cảm xúc của từng vùng.
- Sử dụng màu sắc có hệ thống: mỗi vùng có palette riêng nhưng vẫn thuộc cùng một thế giới.
- Hiệu ứng siêu nhiên cần có ngôn ngữ hình ảnh riêng, không dùng một kiểu hiệu ứng cho mọi cảm xúc.

## 8.2 Emotion Visual Language

Bảng dưới chỉ là gợi ý ban đầu, không phải quy định màu bắt buộc:

| Cảm xúc | Hướng hình ảnh có thể khai thác |
|---|---|
| Wrath | Hình khối sắc, chuyển động mạnh, vết nứt, nhiệt và tương phản cao |
| Grief | Màn sương, hình bóng, vật thể cũ, chuyển động chậm và cảm giác trống rỗng |
| Fear | Không gian khó đọc, bóng tối, silhouette mơ hồ, góc nhìn bị hạn chế |
| Greed | Kim loại, vật liệu quý, sự tích tụ, cấu trúc nặng và tính chiếm hữu |
| Despair | Bề mặt suy tàn, ánh sáng yếu, hình khối rũ xuống và không gian trống |
| Envy | Bản sao, phản chiếu, hình dạng vay mượn và bất đối xứng |
| Pride | Tượng đài, quy mô áp đảo, bố cục đối xứng và hình ảnh tôn vinh bản thân |

## 8.3 Animation và VFX

- Animation cần thể hiện anticipation, impact, follow-through và recovery.
- Chuyển động chiến đấu phải ăn khớp với hitbox.
- Hiệu ứng đòn đánh cần nhấn mạnh hướng, lực và thời điểm va chạm.
- Boss cần animation telegraph khác biệt cho từng nhóm đòn.
- Screen shake, hit-stop, flash và distortion phải có mức độ kiểm soát được.
- Có thể dùng code/shader/procedural effects cho VFX, nhưng không thay thế các animation nhân vật cần được diễn xuất có chủ đích.

## 8.4 Audio Direction

Âm thanh cần hỗ trợ ba mục tiêu:

- Tạo không khí đặc trưng cho từng vùng.
- Truyền đạt tín hiệu gameplay: cảnh báo, hit, parry, damage, phase change và tương tác.
- Phân biệt bản sắc của các hiện thân, giáo phái và Boss.

**NEEDS REVIEW:** Phong cách nhạc, mức độ sử dụng nhạc chủ đề, voice acting và quy mô sản xuất âm thanh.

# 9. UI/UX – Định hướng ban đầu

Các thành phần cần được thiết kế:

- HUD chiến đấu: máu, tài nguyên và trạng thái quan trọng.
- World Map: vùng đã khám phá, checkpoint, cửa khóa và dấu mốc.
- Inventory: vật phẩm, trang bị và vật phẩm lore.
- Ability/Upgrade Menu.
- Quest hoặc journal nếu cần thiết.
- Pause/Settings.
- Accessibility: tùy chọn điều khiển, âm lượng, hiển thị và hỗ trợ đọc tín hiệu.

UI cần giữ được không khí Dark Fantasy nhưng phải dễ đọc trong combat. Không ưu tiên trang trí đến mức làm giảm khả năng nhận biết thông tin quan trọng.

# 10. Technical Overview

Đây là định hướng ở mức GDD; cấu trúc node, scene, script và API sẽ nằm trong Technical Design Document riêng.

Các hệ thống kỹ thuật dự kiến:

- Player Controller.
- Combat Controller.
- Hitbox/Hurtbox.
- Enemy AI và state machine.
- Boss state/phase controller.
- Ability và progression system.
- Interaction system.
- World map và region transition.
- Save/load.
- Dialogue/quest system.
- Audio/VFX/Camera managers.
- Data-driven resources cho enemy, ability, item và Boss khi phù hợp.

Nguyên tắc kỹ thuật:

- Tách gameplay logic khỏi presentation khi có lợi.
- Tránh hard-code dữ liệu của từng enemy/Boss vào một script khổng lồ.
- Dùng resource/configuration cho các thông số có thể cần cân bằng.
- Thiết kế trạng thái và tín hiệu rõ ràng để dễ test.
- Ưu tiên khả năng mở rộng nhưng không xây framework phức tạp trước khi có nhu cầu thực tế.

# 11. Scope và kế hoạch phát triển

## 11.1 Vertical Slice đề xuất

Trước khi sản xuất toàn bộ game, nên xây một vertical slice đại diện cho trải nghiệm cuối cùng.

Nội dung tối thiểu đề xuất:

- Một nhân vật có bộ movement hoàn chỉnh ở mức prototype.
- Một bộ combat cơ bản.
- Một nhóm enemy thường và một enemy tinh nhuệ.
- Một mini-boss hoặc Boss đại diện.
- Một khu vực nhỏ có nhiều tầng/nhánh và một shortcut.
- Một năng lực mở khóa lối đi.
- Một checkpoint và cơ chế save cơ bản.
- Một NPC hoặc chuỗi lore ngắn.
- Một mẫu hoàn chỉnh về art, animation, VFX và audio.

Vertical slice dùng để kiểm tra liệu movement, combat, exploration, art direction và nhịp độ có thực sự kết hợp tốt hay không.

## 11.2 Các milestone cấp cao

| Milestone | Mục tiêu | Điều kiện hoàn thành sơ bộ |
|---|---|---|
| M0 – Design Foundation | Khóa premise, pillars và phạm vi ban đầu | GDD và các quyết định nền tảng được duyệt |
| M1 – Movement Prototype | Kiểm chứng điều khiển nhân vật | Movement ổn định, dễ kiểm soát và đã playtest |
| M2 – Combat Prototype | Kiểm chứng cảm giác chiến đấu | Có attack, enemy phản hồi, hit feedback và test combat |
| M3 – Exploration Prototype | Kiểm chứng vòng lặp Metroidvania | Có khu vực kết nối, khóa năng lực và shortcut |
| M4 – Vertical Slice | Kết hợp gameplay và presentation | Một lát cắt có thể chơi từ đầu đến cuối |
| M5 – Content Production | Sản xuất vùng đất, enemy, Boss và nhiệm vụ | Content được tạo theo pipeline đã kiểm chứng |
| M6 – Alpha/Beta/Release Prep | Hoàn thiện, cân bằng và sửa lỗi | Đạt tiêu chí chất lượng và phạm vi phát hành |

Thứ tự và phạm vi milestone có thể điều chỉnh theo quy mô đội ngũ.

# 12. Tiêu chí thành công

## 12.1 Trải nghiệm người chơi

- Người chơi hiểu mục tiêu khám phá trước mắt mà không cần đọc quá nhiều văn bản.
- Điều khiển nhân vật phản hồi ổn định.
- Combat có tín hiệu rõ và tạo cảm giác tác động thỏa mãn.
- Các khu vực khác biệt cả về không khí lẫn cách chơi.
- Việc mở khóa năng lực tạo ra cảm giác thế giới mở rộng.
- Lore có thể được khám phá theo nhiều lớp và thưởng cho sự tò mò.

## 12.2 Chất lượng thiết kế

- Mỗi vùng đất có nguyên nhân lịch sử cho sự tha hóa.
- Mỗi giáo phái có niềm tin, cách tuyển mộ và động cơ riêng.
- Mỗi Boss có mối liên hệ giữa câu chuyện, cảm xúc và cơ chế chiến đấu.
- Không có hiện thân hoặc giáo phái chỉ khác nhau ở tên gọi và màu sắc.
- Các hệ thống gameplay có thể kiểm thử và cân bằng độc lập ở mức hợp lý.

# 13. Rủi ro thiết kế cần theo dõi

| Rủi ro | Hệ quả | Hướng giảm thiểu |
|---|---|---|
| Lore quá phức tạp | Người chơi khó hiểu động cơ và thế giới | Kể chuyện theo lớp, xác định thông tin người chơi cần biết ở từng giai đoạn |
| Các cảm xúc bị trùng lặp | Boss và vùng đất thiếu bản sắc | Định nghĩa rõ biểu hiện tâm lý, xã hội, môi trường và gameplay của từng cảm xúc |
| Giáo phái chỉ là kẻ xấu một chiều | Xung đột thiếu chiều sâu | Cho tín đồ lý do tin tưởng và lợi ích thực tế từ phép màu |
| Vùng đất chỉ khác về palette | Exploration đơn điệu | Mỗi region phải có cơ chế gameplay và lịch sử riêng |
| VFX làm rối combat | Người chơi không đọc được đòn đánh | Ưu tiên readability, phân cấp hiệu ứng và giới hạn camera effects |
| Scope quá lớn | Dự án kéo dài, khó hoàn thành | Làm prototype và vertical slice trước khi nhân rộng content |
| Cơ chế năng lượng thiếu logic | Lore không thuyết phục | Chốt rõ ngưỡng cộng hưởng, vật dẫn, nghi lễ, hấp thụ và dòng năng lượng |

# 14. Các quyết định còn mở

Đây là danh sách cần xử lý trong các vòng thiết kế tiếp theo. Không tự quyết thay người dùng.

## 14.1 Cốt truyện và thế giới

- [ ] Tên chính thức của game.
- [ ] The Resonance có chủ đích thao túng hay không hiểu thiện ác?
- [ ] Ai hoặc điều gì đã phong ấn The Resonance?
- [ ] Vì sao phong ấn suy yếu ở thời điểm hiện tại?
- [ ] Có một giáo phái đầu tiên hay các giáo phái hình thành độc lập?
- [ ] Danh sách hiện thân cuối cùng và số lượng hiện thân.
- [ ] Các hiện thân có thể chống lại bản thể gốc đến mức nào?
- [ ] Điều gì xảy ra khi một hiện thân bị đánh bại?
- [ ] Năng lượng cảm xúc được lưu trữ, vận chuyển và hấp thụ cụ thể ra sao?
- [ ] Điều kiện để một vùng đất trở thành Emotional Domain.

## 14.2 Nhân vật và gameplay

- [ ] Danh tính, mục tiêu và quá khứ nhân vật chính.
- [ ] Vũ khí và phong cách chiến đấu.
- [ ] Bộ movement và các năng lực mở khóa.
- [ ] Hệ thống máu, resource, healing và death penalty.
- [ ] Cấu trúc progression và reward.
- [ ] Số lượng, thứ tự và vai trò Boss.
- [ ] Mức độ tuyến tính và cấu trúc world map.

## 14.3 Sản xuất

- [ ] Engine và phiên bản chính thức.
- [ ] Nền tảng phát hành.
- [ ] Quy mô đội ngũ và năng lực sản xuất.
- [ ] Art pipeline và độ phân giải mục tiêu.
- [ ] Phạm vi vertical slice.
- [ ] Mục tiêu thời lượng chơi và phạm vi nội dung.

# 15. Glossary – Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| The Resonance | Tên làm việc của thực thể hỗn mang gốc |
| Manifestation | Hiện thân – mảnh bản thể biểu hiện qua một cảm xúc hoặc nhóm cảm xúc |
| Cult | Giáo phái tôn thờ một hiện thân |
| Host | Vật chủ nhận mảnh bản thể hoặc sức mạnh |
| Living Conduit | Vật chủ/vật dẫn giúp tập trung hoặc truyền năng lượng cộng hưởng |
| Emotional Corruption | Quá trình cảm xúc, con người và môi trường bị tha hóa |
| Emotional Energy | Năng lượng sinh ra từ cảm xúc tiêu cực bị khuếch đại đến ngưỡng cộng hưởng |
| Emotional Domain | Vùng đất bị một cảm xúc hoặc hiện thân chi phối mạnh |
| The Wound | Vết thương lịch sử/xã hội tạo điều kiện cho giáo phái khai thác cảm xúc |

---

## Lịch sử phiên bản

| Phiên bản | Nội dung |
|---|---|
| 0.1 | Tạo bản GDD nền tảng từ các ý tưởng đã thảo luận; phân biệt hướng đã thống nhất và các quyết định còn mở |
