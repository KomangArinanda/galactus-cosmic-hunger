# Spesifikasi Tangkap Bintang

## Problem Statement

Pemain laptop ingin game web satu pemain yang bisa langsung dimainkan dan diulang untuk mengejar Rekor Pribadi. Setiap Ronde perlu cukup singkat untuk dicoba kembali dan cukup menantang agar pemain perlu memilih jalur antara mengejar Bintang dan menghindari Musuh.

## Solution

Tangkap Bintang adalah game web bertema langit malam yang memenuhi jendela browser. Pemain menggerakkan Karakter dengan tombol panah untuk mengumpulkan Bintang selama 60 detik. Karakter, Ekor, dan Musuh dapat melintasi keempat tepi arena dan muncul di sisi seberang. Hingga tiga Bintang, satu Booster, dan satu Imun dapat muncul bersamaan. Skor yang naik memanjangkan Ekor dan menambah bagian Karakter yang bisa terkena Benturan. Kedua Musuh mengejar kepala Karakter. Musuh kedua masuk pada detik ke-30 setelah peringatan. Setelah waktu habis, pemain melihat Skor akhir dan Rekor Pribadi, lalu bisa langsung bermain lagi.

## User Stories

1. Sebagai pemain laptop, saya ingin membuka game di browser, agar saya bisa langsung bermain.
2. Sebagai pemain, saya ingin arena memenuhi jendela browser, agar saya bisa menggunakan ruang layar yang tersedia.
3. Sebagai pemain, saya ingin melihat langit malam yang bergerak, agar arena terasa hidup saat saya bermain.
4. Sebagai pemain, saya ingin waktu baru berjalan saat menekan Mulai, agar saya bisa bersiap sebelum Ronde.
5. Sebagai pemain, saya ingin menggerakkan Karakter dengan tombol panah, agar saya bisa bermain dengan keyboard laptop.
6. Sebagai pemain, saya ingin bisa bergerak diagonal dengan kecepatan yang konsisten, agar saya bisa mengatur arah gerak saya.
7. Sebagai pemain, saya ingin Karakter dan Ekor muncul di sisi seberang saat melintasi tepi arena, agar saya bisa memilih rute baru.
8. Sebagai pemain, saya ingin melihat sisa waktu, Skor, dan Rekor Pribadi selama Ronde, agar saya tahu seberapa dekat saya dengan rekor.
9. Sebagai pemain, saya ingin hingga tiga Bintang aktif bersamaan, agar saya punya beberapa sasaran.
10. Sebagai pemain, saya ingin Bintang menetap dengan indikator sisa waktu, agar saya bisa merencanakan urutan tangkapan.
11. Sebagai pemain, saya ingin mendapat satu poin saat kepala Karakter menyentuh Bintang, agar hasil tangkapan langsung terlihat.
12. Sebagai pemain, saya ingin Bintang berikutnya muncul di posisi acak yang berjarak dari Karakter dan Musuh, agar setiap tangkapan menuntut rute baru.
13. Sebagai pemain, saya ingin Ekor mengikuti kepala Karakter dan memanjang saat Skor naik, agar tantangan menghindar meningkat seiring kemajuan saya.
14. Sebagai pemain, saya ingin Ekor memiliki panjang maksimum, agar ruang gerak masih bisa dikelola saat Skor tinggi.
15. Sebagai pemain, saya ingin Musuh pertama sudah mengejar kepala Karakter dari awal Ronde, agar saya perlu bergerak sejak awal.
16. Sebagai pemain, saya ingin melihat peringatan dan titik kemunculan Musuh kedua, agar saya punya waktu untuk menjauh dari lokasi itu.
17. Sebagai pemain, saya ingin Musuh kedua masuk di pertengahan Ronde dengan kecepatan lebih tinggi, agar paruh akhir Ronde terasa lebih menantang.
18. Sebagai pemain, saya ingin Benturan dapat terjadi pada kepala maupun Ekor, agar jalur yang baru saya lewati ikut memengaruhi risiko.
19. Sebagai pemain, saya ingin melihat kilatan di titik Benturan dan Musuh yang menabrak berkedip, agar saya tahu apa yang terjadi.
20. Sebagai pemain, saya ingin Musuh yang menabrak berhenti selama satu detik, agar saya punya kesempatan untuk menjauh.
21. Sebagai pemain, saya ingin Benturan mengurangi satu poin dan memendekkan Ekor sesuai Skor, agar dampak Benturan langsung terlihat.
22. Sebagai pemain, saya ingin satu kontak yang berlanjut hanya mengurangi Skor sekali per Musuh, agar Skor saya tidak terus berkurang selama kontak yang sama.
23. Sebagai pemain, saya ingin Skor berhenti pada nol, agar saya masih punya kesempatan mengejar Rekor Pribadi setelah Benturan di awal Ronde.
24. Sebagai pemain, saya ingin gerakan dekoratif dan animasi Benturan menghormati pengaturan kurangi gerakan di browser, agar saya dapat bermain dengan efek visual yang lebih tenang.
25. Sebagai pemain, saya ingin Skor akhir ditetapkan saat 60 detik habis, agar setiap upaya Rekor Pribadi mendapat waktu yang sama.
26. Sebagai pemain, saya ingin mendapat tanda ketika melampaui Rekor Pribadi, agar saya tahu kapan saya memecahkannya.
27. Sebagai pemain, saya ingin Rekor Pribadi tersimpan saat halaman dimuat ulang, agar saya dapat melanjutkan tantangan di browser yang sama.
28. Sebagai pemain, saya ingin menekan Main Lagi untuk memulai Ronde dari nol dengan Rekor Pribadi tetap tersedia, agar saya bisa langsung mencoba lagi.
29. Sebagai pemain, saya ingin mengambil Booster, agar saya bisa bergerak lebih cepat untuk sementara.
30. Sebagai pemain, saya ingin mengambil Imun, agar kontak Musuh dengan kepala dan Ekor tidak memicu Benturan selama efek aktif.
31. Sebagai pemain, saya ingin melihat hitung mundur Booster dan Imun, agar saya tahu kapan tiap efek akan habis.
32. Sebagai pemain, saya ingin Musuh juga dapat melintasi tepi, agar pengejaran berlanjut saat saya berpindah sisi.

## Implementation Decisions

- Gunakan prototipe web mandiri sebagai acuan. Game berjalan di halaman browser dan menyimpan Rekor Pribadi melalui penyimpanan lokal browser.
- Pisahkan aturan permainan dari tampilan. Aturan Ronde menentukan posisi, tangkapan, Benturan, Skor, dan waktu. Halaman membaca keadaan Ronde untuk menggambar arena dan meneruskan masukan keyboard.
- Arena memenuhi jendela browser. Penyesuaian ukuran saat Ronde berlangsung mempertahankan posisi relatif dan menggunakan skala seragam untuk gambar Karakter, Bintang, Musuh, dan Ekor.
- Ronde dimulai setelah pemain menekan **Mulai** atau **Main Lagi**. Skor awal nol, Ekor kosong, dan hanya Musuh pertama yang aktif. Waktu habis pada detik ke-60 dan Skor menjadi final.
- Tombol panah dapat ditahan. Gerak diagonal dinormalisasi agar laju Karakter tetap sama. Saat jendela kehilangan fokus, masukan arah yang tertahan dibersihkan.
- Kepala Karakter menangkap Bintang, Booster, dan Imun. Item muncul di posisi acak yang berjarak dari Karakter, Musuh aktif, titik masuk Musuh kedua, dan item lain yang sedang tampil. Setiap item menampilkan indikator sisa waktu di arena.
- Ronde dimulai dengan tiga Bintang, masing-masing bernilai satu poin dan bertahan delapan detik. Satu detik setelah sebuah Bintang tertangkap atau kedaluwarsa, slotnya diisi Bintang baru. Arena boleh kosong sementara jika ketiga slot menunggu pengganti.
- Maksimal satu Booster dan satu Imun dapat tampil bersamaan dengan Bintang. Booster muncul pada detik ke-8, 22, 36, dan 50. Imun muncul pada detik ke-11, 25, 39, dan 53. Keduanya bertahan enam detik di arena.
- Booster meningkatkan laju Karakter sebesar 50% selama empat detik. Imun berlaku selama lima detik sejak tangkapan, termasuk jika item diambil pada saat yang sama dengan kontak Musuh. Kedua efek dapat aktif bersamaan dan memiliki hitung mundur sendiri. Main Lagi menghapus semua efek aktif.
- Panjang Ekor mengikuti Skor, dengan satu ruas per poin hingga maksimum 10 ruas. Jika Skor turun, jumlah ruas dihitung ulang dari Skor yang baru.
- Karakter, Ekor, dan Musuh dapat melintas di keempat tepi arena. Musuh mengikuti kepala Karakter lewat jalur terpendek yang tersedia, termasuk lewat tepi. Jarak tangkapan item, Benturan, dan jarak antar-ruas Ekor memperhitungkan tepi yang saling terhubung.
- Kecepatan Musuh pertama 60% dari laju dasar Karakter. Pada detik ke-28, tampilkan pesan singkat dan penanda di titik masuk. Musuh kedua muncul di titik itu pada detik ke-30 dan bergerak dengan kecepatan 75% dari laju dasar Karakter.
- Catat kontak secara terpisah untuk tiap Musuh. Pada kontak baru dengan kepala atau Ekor, kurangi satu poin dengan batas minimum nol. Jika keduanya mulai bersentuhan pada saat yang sama, terapkan penalti per Musuh sampai batas tersebut. Selama Imun aktif, kontak pada kepala dan Ekor diabaikan sepenuhnya. Jika kontak masih berlangsung saat Imun habis, Benturan berlaku saat itu.
- Setiap Benturan memicu cincin cahaya di titik kontak dan membuat Musuh yang menabrak berkedip serta berhenti selama satu detik, termasuk saat Skor sudah nol. Musuh kembali mengejar ketika jeda selesai. Kontak dengan Musuh yang sama perlu terputus sebelum dapat memicu Benturan baru.
- Bintang dekoratif dan kabut bergerak perlahan, lalu warna langit berubah saat Musuh kedua masuk. Saat preferensi kurangi gerakan aktif, tampilkan penanda dan umpan balik Benturan dalam bentuk statis.
- Perbarui Rekor Pribadi hanya jika Skor akhir melampauinya. Ketika penyimpanan browser tidak tersedia, pertahankan rekor dalam sesi halaman.

## Testing Decisions

- Gunakan satu titik pengujian yang disepakati, yaitu halaman game di browser. Uji lewat tombol, masukan keyboard, perubahan ukuran jendela, dan muat ulang. Amati hasilnya melalui timer, Skor, Rekor Pribadi, posisi objek, dan umpan balik yang terlihat.
- Uji alur **Mulai** dan **Main Lagi**, durasi 60 detik, empat arah dan gerak diagonal, Lintas Tepi di keempat sisi, serta perubahan ukuran jendela di tengah Ronde.
- Uji bahwa tiga Bintang dapat tampil bersamaan, bertahan delapan detik, dan diganti setelah jeda satu detik. Setiap tangkapan menambah satu poin dan memperpanjang Ekor hingga batas 10 ruas.
- Uji jadwal dan kedaluwarsa Booster dan Imun, kenaikan laju 50% selama empat detik, perlindungan selama lima detik, dan hitung mundur tiap efek. Periksa bahwa kontak yang masih berlangsung saat Imun habis memicu Benturan.
- Amati peringatan pada detik ke-28 dan kemunculan Musuh kedua pada detik ke-30. Gunakan perpindahan yang terlihat untuk membandingkan arah pengejaran dan kecepatan kedua Musuh terhadap Karakter.
- Uji Benturan dengan kepala dan Ekor. Periksa kilatan, jeda satu detik pada Musuh yang menabrak, Skor minimum nol, dan satu penalti selama kontak berlanjut. Uji penalti berikutnya setelah Karakter menjauh dan menyentuh kembali Musuh yang sama.
- Uji skor akhir yang melampaui, menyamai, dan berada di bawah Rekor Pribadi, lalu muat ulang halaman untuk memeriksa penyimpanan. Uji juga bahwa **Main Lagi** mereset Ronde dan Ekor.
- Periksa latar bergerak, perubahan warna langit, dan versi dengan preferensi kurangi gerakan secara visual di browser laptop.
- Simulasi lokal dari sesi prototipe menjadi acuan skenario. Simulasi tersebut telah mencakup alur Ronde, penilaian, Ekor, kemunculan Musuh kedua, pengejaran, dan aturan Benturan. Pemeriksaan visual di browser masih tertunda.

## Out of Scope

- Mode multipemain, papan peringkat publik, akun, dan sinkronisasi Rekor Pribadi antarperangkat.
- Kontrol sentuh, gamepad, dan penyesuaian tombol.
- Level tambahan, rintangan arena, dan jalur pengejaran yang memprediksi arah pemain.
- Publikasi dan hosting game.

## Further Notes

Halaman `classic.html` memuat Tangkap Bintang dengan Booster, Imun, dan Lintas Tepi. `prototype.html` adalah acuan awal. Perilaku Tangkap Bintang diuji melalui simulasi.

## Galactus: Cosmic Hunger

Buka `index.html` untuk memainkan Galactus dalam ronde 60 detik dengan antarmuka berbahasa Inggris. Tautan prototipe lama `space-prototype/index.html` mengarah ke halaman tersebut. Siluet helm dan zirah ungu-biru mengacu pada komik klasik. Galactus langsung bergerak ke kanan dan terus melaju ke arah terakhir yang dipilih lewat tombol panah. Planet besar memberi satu Energi Kosmik, Planet sedang dua, dan Planet kecil tiga. Rasa lapar menjadi motivasi Galactus mencari Planet sepanjang ronde.

Tiap ukuran punya satu slot. Permukaan Planet berputar dan sisi yang terkena cahaya menyusut selama masa tampil delapan detik. Planet yang diserap meredup dan mengirim aliran energi singkat ke Galactus. Planet yang mencapai malam penuh lenyap saat kedaluwarsa. Slot diisi kembali setelah satu detik pada kedua peristiwa. Latar memakai dua lapisan bintang dan nebula. Preferensi Kurangi Gerakan menghentikan gerak latar, putaran dekoratif Planet, dan animasi aliran energi.

Drone Pertahanan pertama dan kedua mengejar Galactus dengan laju 45% dan 60% dari laju dasarnya. Tiap penyerapan menambah satu ruas Jejak Energi hingga batas sepuluh ruas. Benturan pada Galactus atau Jejak Energi dapat mengurangi Energi Kosmik sebesar satu poin per drone dan memendekkan Jejak Energi satu ruas per poin selama masih ada ruas. Prototipe memakai Rekor Pribadi tersendiri.

### Gelombang Kosmik dan laju ronde

Gelombang Kosmik dipicu dengan Spasi dan siap sejak ronde dimulai. Setiap penggunaan memulai isi ulang enam detik, termasuk saat gelombang meleset. HUD menampilkan sisa waktu dan cincin di sekitar Galactus terisi searah jarum jam. Cincin berdenyut sekali saat penuh jika preferensi Kurangi Gerakan tidak aktif. Gelombang menghancurkan setiap Drone Pertahanan dalam radius tiga lebar Galactus, dengan memperhitungkan Lintas Tepi. Penghancuran drone memberi ruang gerak. Energi Kosmik diperoleh dari Planet.

Satu drone sudah aktif saat ronde dimulai dan drone kedua masuk pada detik ke-30. Drone yang hancur diganti setelah tiga detik. Drone yang masuk menggunakan tepi acak. Pada detik terakhir, penanda oranye muncul di titik masuk dan pesan di atas arena menyebutkan sisinya. Galactus dan drone bergerak pada 70% dari laju sebelumnya selama 20 detik pertama, 85% pada 20 detik berikutnya, lalu 100% pada 20 detik terakhir. HUD menunjukkan tingkat laju saat ini.

Tekan Esc untuk menjeda Ronde. Gerak arena, waktu Ronde, fase Planet, kedatangan drone, dan isi ulang Gelombang berhenti sampai pemain menekan Esc lagi atau memilih Lanjutkan.
