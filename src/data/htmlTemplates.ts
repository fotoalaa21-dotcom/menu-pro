export const SAMPLE_HTML_TEMPLATES = [
  {
    id: 'al-thawqa-gold-caramel',
    name: '👑 التصميم التراثي الفاخر (Caramel Gold & Rust VIP)',
    desc: 'التصميم المعتمد الكامل: هيدر الغلاف النقي، الفئات الدائرية، كروت الأطباق ثنائية الأعمدة، وشريط التنقل الكرملي المنحني',
    code: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Menu Pro</title>
  
  <!-- خط Cairo الأصيل المطابق للتصميم -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
  
  <!-- Font Awesome 6 Icons -->
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  
  <!-- Tailwind CSS -->
  <script src="https://cdn.tailwindcss.com"></script>

  <style>
    * {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
    }

    html, body {
      font-family: 'Cairo', sans-serif;
      background: #FAF6F0;
      color: #1E1611;
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow-x: hidden;
    }

    /* إخفاء شريط التمرير */
    ::-webkit-scrollbar { display: none !important; width: 0 !important; }
    * { -ms-overflow-style: none !important; scrollbar-width: none !important; }

    /* أنيميشن اهتزاز الجرس عند الضغط */
    @keyframes bellShake {
      0% { transform: scale(1) rotate(0deg); }
      15% { transform: scale(1.18) rotate(-22deg); }
      30% { transform: scale(1.18) rotate(22deg); }
      45% { transform: scale(1.12) rotate(-16deg); }
      60% { transform: scale(1.08) rotate(14deg); }
      75% { transform: scale(1.03) rotate(-7deg); }
      90% { transform: scale(1.01) rotate(4deg); }
      100% { transform: scale(1) rotate(0deg); }
    }
    .bell-ring-active {
      animation: bellShake 0.75s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
    }

    /* تأثيرات التلاشي اللطيفة */
    .fade-screen {
      animation: screenFade 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    @keyframes screenFade {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }
  </style>
</head>
<body class="bg-[#FAF6F0] flex flex-col items-center justify-start p-0 m-0 w-full min-h-screen">

  <!-- إشعار التنبيه اللحظي (Toast) -->
  <div id="toast" class="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-[#7E341B] text-amber-50 px-5 py-2.5 rounded-full text-xs font-bold shadow-2xl transition-all duration-300 transform -translate-y-24 opacity-0 pointer-events-none flex items-center gap-2 border border-amber-300/40">
    <i class="fa-solid fa-circle-check text-amber-300"></i>
    <span id="toast-text">تمت إضافة الوجبة بنجاح</span>
  </div>

  <!-- الحاوية الرئيسية للتطبيق -->
  <div class="w-full max-w-md min-h-screen bg-[#FAF6F0] flex flex-col relative pb-24 overflow-x-hidden" id="viewport-container">

    <!-- الشاشة 1: قائمة الطعام الرئيسية -->
    <section id="screen-home" class="fade-screen block">
      
      <!-- القسم العلوي: الهيدر المدمج مع صورة المطعم -->
      <div class="relative w-full h-[240px]">
        <img 
          src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80" 
          alt="Menu Pro" 
          class="w-full h-full object-cover rounded-b-[36px] shadow-sm"
        />
        <div class="absolute inset-0 bg-gradient-to-b from-black/75 via-black/25 to-black/70 rounded-b-[36px]"></div>

        <!-- شريط عناصر الهيدر العلوي -->
        <div class="absolute top-4 inset-x-3.5 flex items-center justify-between z-10">
          
          <!-- اليمين: زر التوصيل الذهبي -->
          <div class="bg-[#E7BE83] text-[#7E341B] px-3.5 py-1.5 rounded-full flex items-center gap-1.5 shadow-md font-black text-[11px] select-none">
            <i class="fa-solid fa-motorcycle text-xs"></i>
            <span>توصيل</span>
          </div>

          <!-- الوسط: محول اللغة -->
          <button onclick="showToast('اللغة الحالية: العربية 🇸🇦')" class="bg-white/95 text-stone-900 font-extrabold px-3 py-1 rounded-full flex items-center gap-1.5 text-[11px] shadow-md border border-stone-200">
            <i class="fa-solid fa-chevron-down text-[9px] text-stone-500"></i>
            <span>AR</span>
            <div class="w-4 h-4 rounded-full bg-[#1E6FD9] text-white flex items-center justify-center text-[9px]">
              <i class="fa-solid fa-globe"></i>
            </div>
          </button>

          <!-- اليسار: اسم وشعار المطعم -->
          <div class="flex items-center gap-2 text-right">
            <div>
              <h1 class="font-black text-[13px] text-white drop-shadow-md leading-tight">Menu Pro</h1>
              <p class="text-[8.5px] text-amber-200/95 font-bold leading-tight">المنيو الرقمي التفاعلي</p>
            </div>
            <div class="w-9 h-9 rounded-full bg-[#1F1916] border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-md text-xs shrink-0">
              <i class="fa-solid fa-utensils"></i>
            </div>
          </div>

        </div>

      </div>

      <!-- شريط التصنيفات الدائرية الأربعة مع السهم الأيمن -->
      <div class="px-3 mt-4" dir="rtl">
        <div class="flex items-center justify-between gap-1">
            
            <div class="text-[#7E341B] px-1 text-base flex items-center justify-center cursor-pointer">
              <i class="fa-solid fa-chevron-right text-xs"></i>
            </div>

            <!-- 1. العروض الخاصة (نشط) -->
            <div onclick="selectCategory('offers', this)" class="category-item flex flex-col items-center flex-1 cursor-pointer">
              <div class="w-[52px] h-[52px] rounded-full bg-[#7E341B] text-amber-50 flex items-center justify-center text-xl shadow-md border-2 border-amber-300/40">
                <i class="fa-solid fa-gift"></i>
              </div>
              <span class="text-[10px] font-black text-stone-900 mt-1.5 text-center">العروض الخاصة</span>
            </div>

            <!-- 2. قسم الشاورما -->
            <div onclick="selectCategory('shawarma', this)" class="category-item flex flex-col items-center flex-1 cursor-pointer">
              <div class="w-[52px] h-[52px] rounded-full bg-[#FAF3EC] text-[#7E341B] flex items-center justify-center text-xl shadow-xs border border-[#D8BEA6]">
                <i class="fa-solid fa-stroopwafel"></i>
              </div>
              <span class="text-[10px] font-bold text-stone-800 mt-1.5 text-center">قسم الشاورما</span>
            </div>

            <!-- 3. سندويشات غربي -->
            <div onclick="selectCategory('sandwiches', this)" class="category-item flex flex-col items-center flex-1 cursor-pointer">
              <div class="w-[52px] h-[52px] rounded-full bg-[#FAF3EC] text-[#7E341B] flex items-center justify-center text-xl shadow-xs border border-[#D8BEA6]">
                <i class="fa-solid fa-bread-slice"></i>
              </div>
              <span class="text-[10px] font-bold text-stone-800 mt-1.5 text-center">سندويشات غربي</span>
            </div>

            <!-- 4. الوجبات الكبرى -->
            <div onclick="selectCategory('meals', this)" class="category-item flex flex-col items-center flex-1 cursor-pointer">
              <div class="w-[52px] h-[52px] rounded-full bg-[#FAF3EC] text-[#7E341B] flex items-center justify-center text-lg shadow-xs border border-[#D8BEA6]">
                <i class="fa-solid fa-drumstick-bite"></i>
              </div>
              <span class="text-[10px] font-bold text-stone-800 mt-1.5 text-center">الوجبات الكبرى</span>
            </div>

          </div>
        </div>

        <!-- شريط البحث العنابي الداكن -->
        <div class="px-3.5 mt-3.5" dir="rtl">
          <div class="w-full bg-[#7E341B] rounded-2xl py-2 px-4 flex items-center justify-between shadow-md">
            <span class="text-amber-900 text-xs font-bold">بحث</span>
            <i class="fa-solid fa-magnifying-glass text-amber-200 text-sm"></i>
          </div>
        </div>

        <!-- شبكة الوجبات ثنائية الأعمدة (2 Columns Grid) -->
        <div class="px-3.5 mt-3.5" dir="rtl">
          <div id="meals-grid" class="grid grid-cols-2 gap-2.5">
            
            <!-- وجبة 1: بطاطس مقلية (اليمين) -->
            <div class="bg-white rounded-2xl p-2.5 shadow-sm border border-stone-200/80 flex flex-col justify-between">
              <div>
                <div class="h-28 w-full rounded-xl overflow-hidden bg-white mb-1.5">
                  <img 
                    src="https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=400&q=80" 
                    alt="بطاطس مقلية" 
                    class="w-full h-full object-cover"
                  />
                </div>
                <h3 class="font-extrabold text-[12px] text-stone-900 leading-tight">بطاطس مقلية</h3>
                <p class="text-[8.5px] text-[#7D7068] mt-1 leading-snug line-clamp-2">
                  أصابع بطاطس مقرمشة ذهبية مع صوص الجبنة الشيدر وبهارات الشيف الخاصة
                </p>
              </div>

              <div class="mt-2.5 pt-1.5 border-t border-stone-100 flex items-center justify-between">
                <button onclick="addToCart(2, 'بطاطس مقلية', 140.00, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=400&q=80')" class="bg-[#7E341B] hover:bg-[#632511] active:scale-95 text-white text-[9px] font-black px-2.5 py-1 rounded-lg transition shadow-xs">
                  إضافة للطلب
                </button>
                <span class="text-[11px] font-black text-stone-900 dir-ltr">₺ 140.00</span>
              </div>
            </div>

            <!-- وجبة 2: ساندويتس فرانسيسكو (اليسار) -->
            <div class="bg-white rounded-2xl p-2.5 shadow-sm border border-stone-200/80 flex flex-col justify-between">
              <div>
                <div class="h-28 w-full rounded-xl overflow-hidden bg-white mb-1.5">
                  <img 
                    src="https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=400&q=80" 
                    alt="ساندويتش فرانسيسكو" 
                    class="w-full h-full object-cover"
                  />
                </div>
                <h3 class="font-extrabold text-[12px] text-stone-900 leading-tight">ساندويتش فرانسيسكو</h3>
                <p class="text-[8.5px] text-[#7D7068] mt-1 leading-snug line-clamp-2">
                  صدر دجاج مشوي متبل مع جبنة الموزاريلا والذرة وصوص المايونيز المميز
                </p>
              </div>

              <div class="mt-2.5 pt-1.5 border-t border-stone-100 flex items-center justify-between">
                <button onclick="addToCart(1, 'ساندويتش فرانسيسكو', 224.00, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=400&q=80')" class="bg-[#7E341B] hover:bg-[#632511] active:scale-95 text-white text-[9px] font-black px-2.5 py-1 rounded-lg transition shadow-xs">
                  إضافة للطلب
                </button>
                <span class="text-[11px] font-black text-stone-900 dir-ltr">₺ 224.00</span>
              </div>
            </div>

          </div>
        </div>

      </section>

      <!-- شاشة 2: العروض والخصومات -->
      <section id="screen-offers" class="fade-screen hidden">
        <div class="bg-[#7E341B] text-white py-3 px-4 text-center rounded-b-2xl shadow">
          <h2 class="text-sm font-black">عروض حصرية وخصومات</h2>
        </div>

        <div class="p-3.5 space-y-3">
          <div class="rounded-2xl overflow-hidden bg-[#241D1A] text-white shadow-lg border border-stone-800">
            <div class="relative h-36">
              <img src="https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=600&q=80" class="w-full h-full object-cover" />
              <span class="absolute top-2 right-2 bg-white text-stone-950 font-black text-[10px] px-2.5 py-0.5 rounded-full shadow">خصم 25%</span>
            </div>
            <div class="p-3">
              <h3 class="font-black text-xs text-white">عرض الشاورما العائلي</h3>
              <p class="text-[9px] text-stone-300 mt-1">استمتع بأجمل الوجبات العائلية والمميزة مع صوصاتنا اللذيذة.</p>
              <div class="mt-2 pt-2 border-t border-stone-700 flex items-center justify-between">
                <span class="text-[10px] text-stone-400 line-through">₺ 850.00</span>
                <span class="text-xs font-black text-amber-400">₺ 140.00</span>
                <button onclick="addToCart(101, 'عرض الشاورما العائلي', 140, 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=600&q=80')" class="bg-[#7E341B] text-white text-[9px] font-bold px-3 py-1 rounded-md">إضافة للطلب</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- شاشة 3: سلة المشتريات -->
      <section id="screen-cart" class="fade-screen hidden">
        <div class="p-3 text-center border-b border-stone-200 bg-white">
          <h2 class="font-black text-xs text-stone-900">سلة المشتريات</h2>
        </div>

        <div class="p-3.5">
          <div id="cart-items-wrapper" class="space-y-2"></div>

          <div class="mt-5 bg-white p-3 rounded-xl border border-stone-200 text-xs space-y-1.5">
            <div class="flex justify-between text-stone-500 font-bold">
              <span>رسوم التوصيل:</span>
              <span class="text-green-600 font-black">مجاني</span>
            </div>
            <div class="flex justify-between font-black text-stone-900 text-sm pt-2 border-t">
              <span>المجموع الكلي:</span>
              <span id="cart-sum-text" class="text-[#7E341B]">₺ 364.00</span>
            </div>
            <button onclick="sendOrderViaWhatsApp()" class="w-full mt-3 bg-[#7E341B] hover:bg-[#632511] text-white py-2 rounded-xl font-black text-xs shadow flex items-center justify-center gap-2">
              <i class="fa-brands fa-whatsapp text-green-300 text-sm"></i>
              <span>إرسال الطلب عبر واتساب</span>
            </button>
          </div>
        </div>
      </section>

      <!-- شاشة 4: عن المطعم -->
      <section id="screen-about" class="fade-screen hidden pb-6">
        <div class="relative h-44 rounded-b-[28px] overflow-hidden shadow-md">
          <img 
            src="https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80" 
            alt="أجواء المطعم" 
            class="w-full h-full object-cover"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-[#201511] via-[#201511]/50 to-transparent flex flex-col justify-end p-4 text-white">
            <span class="text-[10px] font-bold text-amber-300 tracking-wider">مرحباً بكم في Menu Pro</span>
            <h2 class="text-base font-black leading-tight">عالم من المذاق الأصيل والفخامة</h2>
          </div>
        </div>

        <div class="p-3.5 space-y-4 text-stone-800">
          <div class="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-sm">
            <div class="flex items-center gap-2 mb-2">
              <div class="w-7 h-7 rounded-full bg-amber-100 text-[#7E341B] flex items-center justify-center text-xs">
                <i class="fa-solid fa-utensils"></i>
              </div>
              <h3 class="font-black text-xs text-stone-900">قصتنا وهويتنا</h3>
            </div>
            <p class="text-[10px] text-stone-600 leading-relaxed text-justify">
              نجمع بين فنون الطهي الأصيل ولمسات الضيافة العصرية الفاخرة لتقديم تجربة تذوق مميزة.
            </p>
          </div>
        </div>
      </section>

    <!-- شريط التنقل السفلي الكرملي المنحني والمطابق للتصميم بدقة 100% -->
    <nav class="fixed bottom-3 w-[92%] max-w-[390px] h-[64px] z-40 select-none pb-1 flex items-center justify-between px-4 left-0 right-0 mx-auto" dir="ltr">
      
      <!-- خلفية الكبسولة الذهبية مع الانحناء المنساب للأيقونة الوسطى -->
      <svg class="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_8px_20px_rgba(90,45,15,0.25)]" viewBox="0 0 360 64" preserveAspectRatio="none">
        <defs>
          <linearGradient id="goldCaramelBar" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#E5BC85" />
            <stop offset="50%" stop-color="#DAAA70" />
            <stop offset="100%" stop-color="#C28B4E" />
          </linearGradient>
        </defs>
        <path d="M 28,0 
                 L 135,0 
                 C 148,0 156,10 162,18 
                 C 168,26 174,30 180,30 
                 C 186,30 192,26 198,18 
                 C 204,10 212,0 225,0 
                 L 332,0 
                 C 348,0 360,12 360,28 
                 C 360,44 348,64 332,64 
                 L 28,64 
                 C 12,64 0,44 0,28 
                 C 0,12 12,0 28,0 Z" 
              fill="url(#goldCaramelBar)" />
      </svg>

      <!-- 1. أيقونة المينيو (أقصى اليسار) -->
      <button onclick="navGoTo('home')" class="nav-btn relative z-10 flex items-center justify-center cursor-pointer">
        <div id="nav-home-icon-wrap" class="w-11 h-11 rounded-full bg-[#5C2411] text-[#FDE6B0] flex items-center justify-center text-lg shadow-md border-2 border-[#F6D090] transition active:scale-90">
          <i class="fa-solid fa-utensils text-sm"></i>
        </div>
      </button>

      <!-- 2. أيقونة العروض % -->
      <button onclick="navGoTo('offers')" class="nav-btn relative z-10 flex items-center justify-center cursor-pointer">
        <div id="nav-offers-icon-wrap" class="w-9 h-9 flex items-center justify-center text-[#421D0D] text-lg font-black transition active:scale-90">
          <i class="fa-solid fa-percent text-base font-bold"></i>
        </div>
      </button>

      <!-- 3. الزر الأوسط المرتفع (الجرس الذهبي / نداء النادل) -->
      <div class="relative -top-3.5 z-20 flex items-center justify-center cursor-pointer">
        <button 
          id="btn-bell"
          onclick="triggerPhoneCallOrWaiter(this)" 
          class="w-[52px] h-[52px] rounded-full bg-[#5C2411] text-[#FDE6B0] flex items-center justify-center shadow-[0_8px_18px_rgba(92,36,17,0.55)] border-[2.5px] border-[#F6D090] active:scale-90 transition transform"
          title="نداء النادل / اتصال"
        >
          <i id="bell-icon" class="fa-solid fa-bell text-xl text-[#FEE6B4] drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]"></i>
        </button>
      </div>

      <!-- 4. أيقونة السلة / المشتريات -->
      <button onclick="navGoTo('cart')" class="nav-btn relative z-10 flex items-center justify-center cursor-pointer">
        <div id="nav-cart-icon-wrap" class="relative w-9 h-9 flex items-center justify-center text-[#421D0D] text-lg transition active:scale-90">
          <i class="fa-solid fa-basket-shopping text-lg"></i>
          <span id="badge-cart-qty" class="absolute -top-1 -right-1 bg-[#5C2411] text-[#FEE6B4] text-[8px] font-black w-4 h-4 rounded-full flex items-center justify-center border border-[#F6D090]">
            2
          </span>
        </div>
      </button>

      <!-- 5. أيقونة معلومات المطعم (أقصى اليمين) -->
      <button onclick="navGoTo('about')" class="nav-btn relative z-10 flex items-center justify-center cursor-pointer">
        <div id="nav-about-icon-wrap" class="w-9 h-9 flex items-center justify-center text-[#421D0D] text-lg transition active:scale-90">
          <i class="fa-solid fa-circle-info text-lg"></i>
        </div>
      </button>

    </nav>

  </div>

  <script>
    let cart = [
      { id: 1, title: "ساندويتش فرانسيسكو", price: 224.00, qty: 1, img: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=400&q=80" },
      { id: 2, title: "بطاطس مقلية", price: 140.00, qty: 1, img: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=400&q=80" }
    ];

    function addToCart(id, title, price, img) {
      const existing = cart.find(i => i.id === id);
      if (existing) {
        existing.qty += 1;
      } else {
        cart.push({ id, title, price, qty: 1, img });
      }
      renderCart();
      showToast('تمت إضافة "' + title + '" إلى السلة');
      try {
        if (window.parent) {
          window.parent.postMessage({ type: 'MENUPRO_ADD_TO_CART', itemId: id, title: title, price: price, image: img }, '*');
        }
      } catch(e){}
    }

    function changeQty(id, delta) {
      const idx = cart.findIndex(i => i.id === id);
      if (idx !== -1) {
        cart[idx].qty += delta;
        if (cart[idx].qty <= 0) {
          cart.splice(idx, 1);
        }
      }
      renderCart();
    }

    function escHtml(val) {
      return String(val == null ? '' : val).replace(/[&<>"']/g, function(ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
      });
    }

    function safeUrl(raw) {
      const s = String(raw || '').trim();
      return /^https?:\\/\\//i.test(s) || (s.startsWith('/') && !s.startsWith('//')) ? escHtml(s) : '';
    }

    function renderCart() {
      const wrapper = document.getElementById('cart-items-wrapper');
      const badge = document.getElementById('badge-cart-qty');
      const sumText = document.getElementById('cart-sum-text');
      if (!wrapper || !badge || !sumText) return;

      const totalItems = cart.reduce((a, b) => a + b.qty, 0);
      badge.textContent = totalItems;

      wrapper.innerHTML = '';
      let sum = 0;

      if (cart.length === 0) {
        wrapper.innerHTML = '<div class="text-center py-8 text-stone-500 text-xs font-bold">السلة فارغة حالياً</div>';
        sumText.textContent = "₺ 0.00";
        return;
      }

      cart.forEach(item => {
        const safeId = Number(item.id) || 0;
        const safePrice = Number(item.price) || 0;
        const safeQty = Number(item.qty) || 0;
        sum += safePrice * safeQty;
        const row = document.createElement('div');
        row.className = "bg-white p-2.5 rounded-xl border border-stone-200 flex items-center justify-between shadow-sm";
        row.innerHTML = 
          '<div class="flex items-center gap-2">' +
            '<img src="' + safeUrl(item.img) + '" alt="' + escHtml(item.title) + '" class="w-12 h-12 rounded-lg object-cover" />' +
            '<div>' +
              '<h4 class="text-xs font-bold text-stone-900">' + escHtml(item.title) + '</h4>' +
              '<span class="text-[11px] font-black text-[#7E341B]">₺ ' + (safePrice * safeQty).toFixed(2) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="flex items-center gap-2">' +
            '<button onclick="changeQty(' + safeId + ', -1)" class="w-6 h-6 rounded-full bg-stone-100 text-stone-800 text-xs font-black flex items-center justify-center hover:bg-stone-200 active:scale-95 transition">-</button>' +
            '<span class="text-xs font-black text-stone-800 min-w-[14px] text-center">' + safeQty + '</span>' +
            '<button onclick="changeQty(' + safeId + ', 1)" class="w-6 h-6 rounded-full bg-[#7E341B] text-white text-xs font-black flex items-center justify-center hover:bg-[#632511] active:scale-95 transition">+</button>' +
          '</div>';
        wrapper.appendChild(row);
      });

      sumText.textContent = '₺ ' + sum.toFixed(2);
    }

    function navGoTo(screenId) {
      const screens = ['home', 'offers', 'cart', 'about'];
      screens.forEach(s => {
        const sec = document.getElementById('screen-' + s);
        const iconWrap = document.getElementById('nav-' + s + '-icon-wrap');

        if (s === screenId) {
          if (sec) sec.classList.remove('hidden');
          if (iconWrap) {
            iconWrap.className = "w-11 h-11 rounded-full bg-[#5C2411] text-[#FDE6B0] flex items-center justify-center text-lg shadow-md border-2 border-[#F6D090] transition active:scale-90";
          }
        } else {
          if (sec) sec.classList.add('hidden');
          if (iconWrap) {
            iconWrap.className = "w-9 h-9 flex items-center justify-center text-[#421D0D] text-lg transition active:scale-90";
          }
        }
      });

      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function triggerPhoneCallOrWaiter(btn) {
      const icon = document.getElementById('bell-icon');
      if (icon) {
        icon.classList.remove('bell-ring-active');
        void icon.offsetWidth;
        icon.classList.add('bell-ring-active');
      }

      if (navigator && navigator.vibrate) {
        try { navigator.vibrate([60, 40, 90, 40, 130]); } catch(e){}
      }

      showToast('🔔 تم تنبيه طاقم المطعم بنجاح');
      try {
        if (window.parent) {
          window.parent.postMessage({ type: 'MENUPRO_CALL_WAITER' }, '*');
        }
      } catch(e){}
    }

    function triggerBellShake(btn) {
      triggerPhoneCallOrWaiter(btn);
    }

    function selectCategory(cat, el) {
      showToast("تم اختيار التصنيف");
    }

    function showToast(msg) {
      const toast = document.getElementById('toast');
      const text = document.getElementById('toast-text');
      if (!toast || !text) return;
      text.textContent = msg;
      toast.classList.remove('-translate-y-24', 'opacity-0');
      toast.classList.add('translate-y-0', 'opacity-100');
      setTimeout(() => {
        toast.classList.remove('translate-y-0', 'opacity-100');
        toast.classList.add('-translate-y-24', 'opacity-0');
      }, 2000);
    }

    function sendOrderViaWhatsApp() {
      if (cart.length === 0) {
        showToast("السلة فارغة!");
        return;
      }
      let text = "مرحباً، أرغب بتأكيد الطلب التالي:\n";
      let total = 0;
      cart.forEach((i, idx) => {
        text += (idx + 1) + '. ' + i.title + ' (عدد ' + i.qty + ') - ₺ ' + (i.price * i.qty).toFixed(2) + '\n';
        total += i.price * i.qty;
      });
      text += '\nالمجموع الكلي: ₺ ' + total.toFixed(2);
      const waLink = document.createElement('a');
      waLink.href = 'https://wa.me/905550000000?text=' + encodeURIComponent(text);
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      document.body.appendChild(waLink);
      waLink.click();
      waLink.remove();
    }

    window.addEventListener('DOMContentLoaded', () => {
      renderCart();
    });
  </script>
</body>
</html>`
  },
  {
    id: 'royal-gold',
    name: '👑 الملكي الذهبي والأسود (Royal Gold VIP)',
    desc: 'تصميم عثماني فاخر مع كروت أطباق راقية وأقسام انسيابية',
    code: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>قائمة الطعام الملكية</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Cairo', sans-serif; }
    body { background-color: #080a10; color: #f8fafc; padding: 16px; min-height: 100vh; }
    .header { text-align: center; padding: 26px 16px; background: linear-gradient(135deg, #181c2b, #0b0e17); border-radius: 24px; border: 1.5px solid #d4af37; margin-bottom: 20px; box-shadow: 0 12px 30px rgba(0,0,0,0.6); position: relative; overflow: hidden; }
    .header::after { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at 50% 0%, rgba(212,175,55,0.15), transparent 70%); }
    .logo { font-size: 44px; margin-bottom: 6px; }
    .title { font-size: 22px; font-weight: 900; color: #fbbf24; letter-spacing: -0.5px; }
    .subtitle { font-size: 12px; color: #cbd5e1; margin-top: 4px; font-weight: 600; }
    .categories { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 12px; margin-bottom: 18px; scrollbar-width: none; }
    .cat-btn { background: #151926; color: #cbd5e1; border: 1px solid #334155; padding: 9px 18px; border-radius: 14px; font-size: 12px; font-weight: 800; white-space: nowrap; cursor: pointer; transition: 0.2s; }
    .cat-btn.active { background: #fbbf24; color: #090c15; border-color: #f59e0b; box-shadow: 0 4px 14px rgba(245,158,11,0.4); }
    .dishes { display: grid; grid-template-columns: 1fr; gap: 14px; }
    .dish-card { background: #111420; border: 1px solid rgba(251, 191, 36, 0.2); border-radius: 20px; padding: 14px; display: flex; gap: 14px; align-items: center; box-shadow: 0 6px 16px rgba(0,0,0,0.4); transition: transform 0.2s; }
    .dish-img { width: 90px; height: 90px; border-radius: 16px; object-fit: cover; border: 1.5px solid rgba(251,191,36,0.3); }
    .dish-info { flex: 1; min-width: 0; }
    .dish-name { font-size: 15px; font-weight: 900; color: #fff; }
    .dish-desc { font-size: 11px; color: #94a3b8; margin: 4px 0 8px; line-height: 1.4; }
    .dish-bottom { display: flex; justify-content: space-between; align-items: center; }
    .dish-price { font-size: 15px; font-weight: 900; color: #34d399; }
    .order-btn { background: #fbbf24; color: #090c15; border: none; padding: 7px 16px; border-radius: 12px; font-size: 11px; font-weight: 900; cursor: pointer; transition: 0.2s; }
    .order-btn:hover { background: #f59e0b; transform: scale(1.03); }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">👑</div>
    <div class="title">مطعم وكافيه السلطان</div>
    <div class="subtitle">نكهات راقية ومشاوي عثمانية أصلية 🥩🔥</div>
  </div>
  <div class="categories">
    <button class="cat-btn active">الكل 🍽️</button>
    <button class="cat-btn">المشاوي الملكية 🥩</button>
    <button class="cat-btn">البيتزا والباستا 🍕</button>
    <button class="cat-btn">المشروبات والحلويات 🍹</button>
  </div>
  <div class="dishes">
    <div class="dish-card">
      <img src="https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=400&q=80" class="dish-img" alt="مشاوي">
      <div class="dish-info">
        <div class="dish-name">كباب عثماني مشوي فاخر</div>
        <div class="dish-desc">لحم بلدي طازج متبل بأسرار البهارات التركية مع خبز الصاج</div>
        <div class="dish-bottom">
          <div class="dish-price">290 ₺</div>
          <button class="order-btn" onclick="this.textContent='تمت الإضافة ✓'; setTimeout(() => this.textContent='طلب ➕', 1500);">طلب ➕</button>
        </div>
      </div>
    </div>
    <div class="dish-card">
      <img src="https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=400&q=80" class="dish-img" alt="ستيك">
      <div class="dish-info">
        <div class="dish-name">ستيك تندرلوين صوص الزبدة</div>
        <div class="dish-desc">قطعة لحم تندرلوين طرية مع خضار سوتيه وصوص مشروم</div>
        <div class="dish-bottom">
          <div class="dish-price">440 ₺</div>
          <button class="order-btn" onclick="this.textContent='تمت الإضافة ✓'; setTimeout(() => this.textContent='طلب ➕', 1500);">طلب ➕</button>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`
  },
  {
    id: 'modern-glass',
    name: '🧊 زجاجي عصري وناصع (Glassmorphism Dark)',
    desc: 'تصميم فائق الحداثة مع خلفيات زجاجية شفافة وتأثيرات Neon',
    code: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Modern Digital Menu</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Cairo', sans-serif; }
    body { background: radial-gradient(circle at top, #1e1b4b, #030712); color: #fff; padding: 18px; min-height: 100vh; }
    .card { background: rgba(255,255,255,0.05); backdrop-filter: blur(16px); border: 1px solid rgba(255,255,255,0.12); border-radius: 24px; padding: 18px; margin-bottom: 16px; box-shadow: 0 8px 32px rgba(0,0,0,0.37); }
    .badge { background: #38bdf8; color: #030712; font-size: 10px; font-weight: 900; padding: 4px 10px; border-radius: 20px; display: inline-block; }
    .title { font-size: 20px; font-weight: 900; margin: 8px 0 4px; color: #f8fafc; }
    .price { font-size: 16px; font-weight: 900; color: #38bdf8; }
  </style>
</head>
<body>
  <div class="card" style="text-align: center; padding: 24px;">
    <span class="badge">🚀 منيو تفاعلي زجاجي</span>
    <h1 class="title">BISTRO & LOUNGE</h1>
    <p style="font-size: 12px; color: #94a3b8;">أفضل وأرقى المشروبات والوجبات العصرية</p>
  </div>
  <div class="card" style="display: flex; gap: 14px; align-items: center;">
    <img src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=300&q=80" style="width: 80px; height: 80px; border-radius: 18px; object-fit: cover;" />
    <div style="flex:1;">
      <h3 style="font-size: 15px; font-weight: 800;">سماش برجر دبل تشيز 🍔</h3>
      <p style="font-size: 11px; color: #94a3b8; margin: 4px 0;">قطعتين لحم بلاك أنجوس مع صوص سموكي</p>
      <div class="price">220 ₺</div>
    </div>
  </div>
</body>
</html>`
  }
];
