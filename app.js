(function () {
  const BOOKMARK_KEY = 'pogeun_bookmarks';
  let bookmarks = [];
  try { bookmarks = JSON.parse(localStorage.getItem(BOOKMARK_KEY)) || []; } catch (e) {}

  // 실제 DB에 글이 아직 없어도 커뮤니티가 비어 보이지 않도록 보여주는 안내용 예시 글
  const SAMPLE_POSTS = [
    {
      id: 'guide-breed-care',
      category: '건강·영양',
      title: '[기본정보] 견종별 케어, 포메라니안·말티즈·푸들·비숑·시바·치와와·닥스훈트·골든리트리버',
      author: '구르미의 하루',
      date: '2026. 12. 22.',
      image: 'banner-walk.jpg',
      tags: ['견종별','포메라니안','말티즈','푸들','비숑','시바','치와와','닥스훈트','골든리트리버'],
      likes: 0, commentCount: 0,
      content:
        '견종마다 털과 체형, 활동량이 달라 돌봄의 초점이 조금씩 달라요. 아래는 일반적인 생활 정보예요.\n\n' +
        '• 포메라니안: 이중모라 빗질을 자주 해 엉킴을 풀어주세요. 몸통 털을 바짝 미는 미용은 털이 고르게 자라지 않을 수 있어 가위컷을 상담해 보세요. 작은 관절에 부담이 가지 않게 체중 관리와 미끄럼 방지가 중요해요.\n' +
        '• 말티즈: 흰 털은 눈물 자국과 엉킴이 눈에 잘 띄어요. 눈 주변을 부드럽게 닦고, 빗질로 엉킴을 예방해 주세요.\n' +
        '• 푸들: 털이 계속 자라는 편이라 정기 미용과 빗질이 필요해요. 귀 안쪽 털과 습기를 살펴주세요.\n' +
        '• 시바: 이중모 털갈이 시기에 빠지는 속털이 많아요. 억지로 당기지 말고 빗으로 천천히 정리해 주세요.\n' +
        '• 비숑프리제: 곱슬 털이 계속 자라 엉키기 쉬워요. 빗질을 자주 하고 정기 미용으로 뭉친 털을 예방해 주세요. 흰 털이라 눈 주변 착색도 살펴보세요.\n' +
        '• 치와와: 몸집이 작아 추위에 약한 편이에요. 겨울 산책에는 옷을 입히고, 높은 곳에서 뛰어내리지 않게 계단·경사로를 써 주세요.\n' +
        '• 닥스훈트: 허리가 길어 점프와 계단 오르내리기가 부담이 될 수 있어요. 경사로를 쓰고 체중이 늘지 않게 관리해 주세요. 안을 때는 가슴과 엉덩이를 함께 받쳐 주세요.\n' +
        '• 골든리트리버: 이중모라 털 빠짐이 많고 활동량이 커요. 털갈이 시기 빗질을 늘리고, 매일 충분한 산책과 놀이 시간을 챙겨 주세요.\n\n' +
        '주의: 이 글은 의료 상담이 아니에요. 절뚝임, 기침, 피부 붉어짐, 식욕 저하 같은 이상이 보이면 동물병원에서 진료받으세요.'
    },
    {
      id: 'guide-question',
      category: '질문·고민',
      title: '[기본정보] 질문할 때 이렇게 적으면 답이 빨라요',
      author: '구르미의 하루',
      date: '2026. 12. 22.',
      image: 'post-room.jpg',
      tags: ['질문','고민','견종별'],
      likes: 0, commentCount: 0,
      content:
        '궁금한 점을 남길 때 아래 네 가지를 함께 적어주세요.\n\n' +
        '1) 견종과 나이대  2) 언제부터인지  3) 먹고 자고 노는 모습에 변화가 있는지  4) 이미 해본 것\n\n' +
        '예: “포메라니안 3살, 어제부터 밥을 남겨요. 산책은 평소 같아요. 간식은 줄여봤어요.”\n\n' +
        '주의: 구토·설사 반복, 호흡 곤란, 경련, 피가 섞인 배변처럼 급한 증상은 커뮤니티 답을 기다리지 말고 동물병원에 먼저 연락하세요.'
    },
    {
      id: 'guide-sleep',
      category: '일상·놀이',
      title: '낮잠 자는 우리 아이, 편안한 수면 환경 만들어 주기',
      author: '구르미의 하루',
      date: '2026. 12. 17.',
      image: 'post-nap.jpg',
      tags: ['포메라니안', '낮잠', '수면'],
      likes: 0,
      commentCount: 0,
      content:
        '우리 아이가 바닥에서 낮잠을 자고 있을 때면 괜히 발소리를 조심하게 되죠. 털이 풍성한 아이들은 체온 조절을 위해 서늘한 바닥을 좋아하기도 해요.\n\n' +
        '• 낮잠 자리는 직사광선을 피하고 통풍이 잘 되는 곳으로\n' +
        '• 쿠션은 너무 푹신하지 않게, 세탁하기 쉬운 소재로\n' +
        '• 자는 동안에는 깨우지 않고 충분히 재우기\n' +
        '• 잠에서 깬 뒤에는 물을 마실 수 있게 준비해 주기\n\n' +
        '사소한 것 같지만, 하루의 절반을 자는 아이에게는 가장 중요한 환경이에요. 여러분만의 낮잠 꿀팁도 댓글로 나눠주세요! 🐾'
    },
    {
      id: 'guide-walk',
      category: '훈련·산책',
      title: '산책 전후 5분, 꼭 챙겨주면 좋은 작은 습관',
      author: '구르미의 하루',
      date: '2026. 12. 16.',
      image: 'post-sit.jpg',
      tags: ['산책', '훈련', '발닦기'],
      likes: 0,
      commentCount: 0,
      content:
        '산책은 나가기 전부터 돌아온 뒤까지가 모두 훈련이에요.\n\n' +
        '1) 나가기 전: 하네스·목줄을 차분히 착용하고, 문 앞에서 잠깐 기다리는 연습을 해요.\n' +
        '2) 산책 중: 아이가 냄새를 맡을 때는 여유를 주되, 줄을 당기면 멈춰 서서 기다려요.\n' +
        '3) 돌아온 뒤: 발바닥과 배를 미지근한 물로 닦고, 발 사이 털이 젖었으면 꼭 말려주세요.\n' +
        '4) 보상: 산책이 끝나면 칭찬과 함께 좋아하는 간식을 조금 줘요.\n\n' +
        '외출할 때는 목줄·가슴줄 2m 이내, 인식표, 배변봉투를 챙기는 것이 기본이에요. 공동주택 실내 공용공간에서는 안거나 목줄을 짧게 잡아주세요.\n\n매일 조금씩 반복하면 어느새 차분한 산책 친구가 되어 있을 거예요.'
    },
    {
      id: 'guide-adopt',
      category: '입양·생활팁',
      title: '처음 반려동물을 맞이한다면? 준비물과 적응 체크리스트',
      author: '구르미의 하루',
      date: '2026. 12. 15.',
      image: 'post-room.jpg',
      tags: ['입양', '준비물', '첫걸음'],
      likes: 0,
      commentCount: 0,
      content:
        '새 가족을 맞이하기 전에 미리 준비해 두면 아이도 보호자도 훨씬 수월해요.\n\n' +
        '• 기본 준비물: 사료·물그릇, 안전한 잠자리, 배변 패드, 이동장, 목줄·하네스, 장난감\n' +
        '• 집 안 점검: 바닥에 떨어진 작은 물건, 전선, 위험한 식물이 없는지 확인\n' +
        '• 첫 며칠: 새로운 환경에 적응하도록 조용한 공간을 만들어 주고, 무리하게 안거나 놀아주지 않기\n' +
        '• 병원 방문: 예방접종·구충·중성화 일정을 미리 확인하고 가까운 동물병원을 알아두기\n\n' +
        '• 동물등록: 월령 2개월 이상 개는 등록 대상이에요. 소유권을 얻은 날부터 30일 이내 신청이 원칙이니 지자체·동물병원에 확인하세요.\n\n아이는 천천히 마음을 열어요. 하루하루 조금씩 신뢰를 쌓아가는 시간을 함께해요. 처음 입양을 고민 중이시라면 편하게 질문도 남겨주세요!'
    },
    {
      id: 'guide-health',
      category: '건강·영양',
      title: '포메라니안 관절·피부, 평소에 이렇게 살펴보세요',
      author: '구르미의 하루',
      date: '2026. 12. 14.',
      image: 'post-sofa.jpg',
      tags: ['건강', '슬개골', '포메라니안'],
      likes: 0,
      commentCount: 0,
      content:
        '포메라니안처럼 작은 견종은 슬개골과 피부 건강을 평소에 자주 살펴보는 것이 좋아요.\n\n' +
        '• 걷는 모습: 다리를 절거나 깡충거리며 걷지 않는지 확인해요.\n' +
        '• 발바닥: 산책 후 발바닥이 빨개지거나 갈라지지 않았는지 살펴요.\n' +
        '• 피부·귀: 긁거나 냄새가 심해지면 미용 주기를 점검하고, 귀 안쪽은 부드러운 패드로 닦아요.\n' +
        '• 체중: 간식은 하루 사료량의 10% 이내로, 비만은 관절에 부담을 줘요.\n\n' +
        '이 글은 일반적인 생활 정보이며, 이상 증상이 보이면 반드시 동물병원에서 진료를 받아 주세요.'
    },
    {
      id: 'guide-welcome',
      category: '입양·생활팁',
      title: '구르미의 하루, 이렇게 이용해 보세요',
      author: '구르미의 하루',
      date: '2026. 12. 13.',
      image: 'banner-walk.jpg',
      tags: ['안내', '이용방법', '커뮤니티'],
      likes: 0,
      commentCount: 0,
      content:
        '구르미의 하루는 반려동물과 함께하는 일상과 정보를 자유롭게 나누는 무료 커뮤니티예요.\n\n' +
        '• 글쓰기: 오른쪽 위 \'로그인\' 후 \'글쓰기\' 버튼을 누르면 나만의 이야기를 남길 수 있어요.\n' +
        '• 주제: 질문·고민 / 건강·영양 / 훈련·산책 / 일상·놀이 / 입양·생활팁 중 알맞은 주제를 골라주세요.\n' +
        '• 검색·저장: 궁금한 키워드로 검색하고, 마음에 드는 글은 🔖 버튼으로 저장해 두세요.\n' +
        '• 앱 설치: 상단의 \'📲 앱 설치\' 버튼을 누르면 스마트폰 홈 화면에 앱처럼 설치할 수 있어요.\n\n' +
        '이 화면의 글들은 서비스 안내용 예시 글이에요. 첫 번째 실제 이야기의 주인공이 되어 주세요! 🐾'
    }
  ];

  async function api(path, body, method) {
    const r = await fetch(path, body === undefined && !method ? { credentials: 'same-origin', cache: 'no-store' } : { method: method || 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || '요청에 실패했습니다. (' + r.status + ')');
    return d;
  }

  const formatDate = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString('ko-KR', { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  let dbPosts = [];
  let posts = [];
  let currentUser = '';
  let isAdmin = false;
  let activeCategory = '전체';
  let searchQuery = '';
  let sortBy = 'latest';
  let savedOnly = false;
  let visiblePostLimit = 6; // 스크롤 축소: 처음 6개만 보이고 더 보기/접기
  let currentDetailId = null;
  let editingPostId = null;
  let pendingPhotoFile = null;   // 새로 고른 파일 (등록 시 업로드)
  let currentPhotoId = null;     // 수정 중인 글의 기존 사진
  let removeCurrentPhoto = false;

  function setPhotoPreview(src) {
    const wrap = document.getElementById('photoPreviewWrap');
    const img = document.getElementById('photoPreview');
    if (src) { img.src = src; wrap.classList.remove('hidden'); wrap.classList.add('flex'); }
    else { img.removeAttribute('src'); wrap.classList.add('hidden'); wrap.classList.remove('flex'); }
  }
  function resetPhotoState() {
    pendingPhotoFile = null; currentPhotoId = null; removeCurrentPhoto = false;
    const input = document.getElementById('postPhoto'); if (input) input.value = '';
    setPhotoPreview(null);
  }
  // 캔버스로 다시 그려 크기 축소 + EXIF(위치 등) 제거
  async function compressPhoto(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let blob = null;
    for (const quality of [0.85, 0.7, 0.55, 0.4]) {
      blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
      if (blob && blob.size <= 1900000) break;
    }
    if (!blob) throw new Error('사진을 처리하지 못했어요. 다른 사진으로 시도해 주세요.');
    return blob;
  }
  async function uploadPhoto(file) {
    let blob;
    try { blob = await compressPhoto(file); }
    catch (e) {
      if (file.size > 1900000) throw new Error('사진이 너무 커요. 1.9MB 이하 사진으로 올려 주세요.');
      blob = file;
    }
    if (blob.size > 1900000) throw new Error('사진이 너무 커요. 조금 작은 사진으로 올려 주세요.');
    const form = new FormData();
    form.append('file', blob, 'photo.jpg');
    const r = await fetch('/api/images', { method: 'POST', credentials: 'same-origin', body: form });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || '사진 업로드에 실패했어요.');
    return d.id;
  }

  function buildPosts() {
    // 견종별 케어 안내 글(첫 번째)은 '견종별 케어' 칩의 대상이라 실제 글이 늘어도 항상 남깁니다.
    const sampleLimit = dbPosts.length >= 10 ? 1 : dbPosts.length >= 3 ? 2 : SAMPLE_POSTS.length;
    posts = [...dbPosts, ...SAMPLE_POSTS.slice(0, sampleLimit)].map((p) => ({
      ...p,
      tags: p.tags || [],
      isSample: !!p.isSample || SAMPLE_POSTS.some((s) => s.id === p.id),
      bookmarked: bookmarks.includes(p.id)
    }));
  }

  async function loadPosts() {
    try {
      const d = await api('/api/posts');
      dbPosts = (d.posts || []).map((p) => ({
        id: p.id,
        category: p.category,
        title: p.title,
        content: p.body,
        author: p.display_name,
        date: formatDate(p.created_at),
        likes: p.reaction_count,
        commentCount: p.comment_count,
        tags: [], image: p.image_id ? '/api/images/' + p.image_id : null, imageId: p.image_id || null,
        isSample: false, isMine: !!p.is_mine
      }));
    } catch (e) {
      showToast(e.message);
    }
    buildPosts();
    renderPosts();
    openDeepLinkedPost();
    const note=document.getElementById('communityNote'); if(note){ if(dbPosts.length===0){note.textContent='아직 실제 이웃 글이 없어요. 가짜 글을 만들지 않아요. 아래 “안내” 글은 예시이며, 첫 질문을 남기면 실제 이야기가 시작돼요.';note.classList.remove('hidden');} else note.classList.add('hidden'); }
  }

  function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 2400);
  }

  function updateAuthUI() {
    const authBtn = document.getElementById('authBtn');
    if (currentUser) {
      authBtn.textContent = currentUser + '님';
      authBtn.title = '계정 메뉴 (로그아웃·복구 코드 재발급·선택정보 삭제·탈퇴)';
    } else {
      authBtn.textContent = '로그인';
      authBtn.title = '';
    }
    // 관리자 링크는 관리자 확인 후에만 DOM에 만듭니다(일반 방문자 화면·소스에 노출 최소화).
    [['adminLinkSlot','adminLink','hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-forest/30 bg-sage px-3 py-2 text-sm font-semibold text-forest sm:inline-flex','⚙️ 관리자'],
     ['mobileAdminLinkSlot','mobileAdminLink','flex items-center justify-center gap-1.5 rounded-full border border-forest/30 bg-white px-4 py-2.5 text-sm font-semibold text-forest','⚙️ 관리자 대시보드']].forEach(([slotId,id,cls,label])=>{
      const slot=document.getElementById(slotId); if(!slot) return;
      slot.textContent='';
      if(!isAdmin) return;
      const a=document.createElement('a'); a.id=id; a.href='/admin.html'; a.className=cls; a.textContent=label; a.title='관리자 대시보드';
      slot.appendChild(a);
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getFilteredPosts() {
    let list = posts.slice();
    if (activeCategory !== '전체') {
      list = list.filter((p) => p.category === activeCategory);
    }
    if (savedOnly) {
      list = list.filter((p) => p.bookmarked);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase().replace(/\s+/g, ' ');
      const tokens = q.split(' ').filter(Boolean);
      list = list.filter((p) => {
        const haystack = [p.title, p.content, p.author, p.category, ...(p.tags || [])].join(' ').toLowerCase();
        if (haystack.includes(q)) return true;
        // '견종별 케어'처럼 띄어 쓴 검색도 안내 글(제목·태그)과 연결합니다.
        if ((q.includes('견종별') || q.includes('견종')) && (haystack.includes('견종별') || p.id === 'guide-breed-care')) return true;
        return tokens.length > 1 && tokens.every((t) => haystack.includes(t));
      });
    }
    // 실제 DB 글이 항상 먼저 표시되고, 안내용 예시 글은 뒤에 정렬됩니다.
    list.sort((a, b) => {
      if (!!a.isSample !== !!b.isSample) return a.isSample ? 1 : -1;
      if (sortBy === 'popular') return (b.likes || 0) - (a.likes || 0);
      if (sortBy === 'comments') return (b.commentCount || 0) - (a.commentCount || 0);
      return 0;
    });
    return list;
  }

  function renderPosts() {
    const grid = document.getElementById('postsGrid');
    const emptyState = document.getElementById('emptyState');
    const filterStatus = document.getElementById('filterStatus');
    const filterStatusText = document.getElementById('filterStatusText');
    const clearSearchBtn = document.getElementById('clearSearchBtn');

    clearSearchBtn.classList.toggle('hidden', !searchQuery.trim());

    const filtered = getFilteredPosts();
    const hasFilter = activeCategory !== '전체' || savedOnly || searchQuery.trim();
    if (hasFilter) {
      filterStatus.classList.remove('hidden');
      filterStatus.classList.add('flex');
      const parts = [];
      if (activeCategory !== '전체') parts.push('주제: ' + activeCategory);
      if (savedOnly) parts.push('저장한 글');
      if (searchQuery.trim()) parts.push('검색어: "' + searchQuery.trim() + '"');
      filterStatusText.textContent = parts.join(' · ') + ' — 총 ' + filtered.length + '개의 이야기';
    } else {
      filterStatus.classList.add('hidden');
      filterStatus.classList.remove('flex');
    }

    grid.innerHTML = '';
    if (filtered.length === 0) {
      const et = document.getElementById('emptyTitle');
      const ed = document.getElementById('emptyDesc');
      if (et && ed) {
        if (savedOnly && !searchQuery.trim()) { et.textContent = '저장한 글이 아직 없어요'; ed.textContent = '마음에 드는 글의 🔖를 눌러 저장해 보세요.'; }
        else if (searchQuery.trim()) { et.textContent = '검색 결과가 없어요'; ed.textContent = '검색어를 바꾸거나 첫 번째 이야기를 직접 남겨보세요.'; }
        else { et.textContent = '조건에 맞는 이야기가 아직 없어요'; ed.textContent = '다른 주제를 보거나 첫 번째 이야기를 직접 남겨보세요.'; }
      }
      emptyState.classList.remove('hidden');
      emptyState.classList.add('flex');
      const moreBtnEmpty = document.getElementById('toggleMorePostsBtn');
      if (moreBtnEmpty) moreBtnEmpty.classList.add('hidden');
      return;
    }
    emptyState.classList.add('hidden');
    emptyState.classList.remove('flex');

    filtered.slice(0, visiblePostLimit).forEach((post) => {
      const card = document.createElement('article');
      card.className = 'group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-sage-border bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-forest/50 hover:shadow-md';
      card.dataset.id = post.id;

      const tagsHtml = (post.tags || []).slice(0, 3).map((t) => `<span class="rounded-full bg-cream px-2.5 py-0.5 text-xs font-medium text-muted">#${escapeHtml(t)}</span>`).join('');
      const imageHtml = post.image
        ? `<div class="h-40 w-full overflow-hidden bg-sage"><img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" loading="lazy" class="h-full w-full object-cover transition duration-300 group-hover:scale-105" /></div>`
        : '';
      const sampleBadge = post.isSample
        ? '<span class="rounded-full bg-[#F3E6DB] px-2 py-0.5 text-xs font-semibold text-forest">안내</span>'
        : '';

      card.innerHTML = `
        ${imageHtml}
        <div class="flex flex-1 flex-col p-4">
          <div class="flex items-center justify-between gap-2">
            <span class="flex items-center gap-1.5">
              <span class="rounded-full bg-sage px-2.5 py-0.5 text-xs font-semibold text-forest">${escapeHtml(post.category)}</span>
              ${sampleBadge}
            </span>
            <span class="text-xs text-muted">${escapeHtml(post.date)}</span>
          </div>
          <h3 class="mt-2.5 line-clamp-2 [word-break:keep-all] text-base font-bold leading-snug text-ink group-hover:text-forest">${escapeHtml(post.title)}</h3>
          <p class="mt-2 line-clamp-3 flex-1 text-xs leading-relaxed text-muted">${escapeHtml(post.content)}</p>
          <div class="mt-3 flex flex-wrap gap-1.5">${tagsHtml}</div>
          <div class="mt-4 flex items-center justify-between border-t border-[#F0EFE8] pt-3 text-xs text-muted">
            <span class="font-semibold text-ink">${escapeHtml(post.author)}</span>
            <div class="flex items-center gap-3">
              <button type="button" data-action="like" data-id="${escapeHtml(post.id)}" aria-label="좋아요" class="inline-flex items-center gap-1 p-1 transition hover:text-forest ${post.liked ? 'font-bold text-rose-500' : ''}">
                <span>${post.liked ? '❤️' : '🤍'}</span>
                <span>${post.likes}</span>
              </button>
              <span class="inline-flex items-center gap-1">
                <span>💬</span>
                <span>${post.commentCount}</span>
              </span>
              <button type="button" data-action="bookmark" data-id="${escapeHtml(post.id)}" aria-label="${post.bookmarked ? '저장 해제' : '저장'}" aria-pressed="${post.bookmarked ? 'true' : 'false'}" class="p-1 transition hover:text-forest ${post.bookmarked ? 'text-forest' : 'opacity-40'}">
                🔖
              </button>
            </div>
          </div>
        </div>
      `;
      grid.appendChild(card);
    });
    const moreBtn = document.getElementById('toggleMorePostsBtn');
    if (moreBtn) {
      if (filtered.length > 6) {
        moreBtn.classList.remove('hidden');
        const expanded = visiblePostLimit >= filtered.length;
        moreBtn.textContent = expanded ? '이야기 접기' : '이야기 더 보기 (' + (filtered.length - visiblePostLimit) + '개 더)';
        moreBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      } else {
        moreBtn.classList.add('hidden');
      }
    }
  }

  function updateCategoryTabsUI() {
    document.querySelectorAll('.cat-tab').forEach((btn) => {
      const active = btn.dataset.cat === activeCategory;
      btn.className = active
        ? 'cat-tab rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white transition sm:text-sm'
        : 'cat-tab rounded-full bg-white px-4 py-2 text-xs font-semibold text-muted transition hover:text-forest sm:text-sm';
    });
  }

  function openWriteModal() {
    if (!currentUser) { showToast('글을 쓰려면 먼저 로그인해 주세요.'); openLogin(); pendingWriteIntent = 'general'; return; }
    if (!editingPostId) { document.getElementById('writeForm').reset(); resetPhotoState(); }
    const writeTitle = document.getElementById('writeModalTitle');
    const writeSubmit = document.getElementById('writeSubmitBtn');
    if (writeTitle) writeTitle.textContent = editingPostId ? '이야기 수정하기' : '우리 이야기 남기기';
    if (writeSubmit) writeSubmit.textContent = editingPostId ? '수정 완료' : '등록하기';
    updateHealthWarning();
    const modal = document.getElementById('writeModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    modal.setAttribute('aria-hidden', 'false');
    const closeBtn = document.getElementById('closeInstallModalBtn');
    if (closeBtn) closeBtn.focus();
  }

  function closeWriteModal() {
    editingPostId = null; resetPhotoState();
    const modal = document.getElementById('writeModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    modal.setAttribute('aria-hidden', 'true');
  }

  // 글 주소: /?post=<id> 딥링크. 신고 안내의 "글 주소"와 같은 주소를 복사·공유합니다.
  // 글을 열 때 history 항목을 쌓아 폰 뒤로가기가 이전 페이지로 나가지 않고 글만 닫게 합니다.
  function postUrl(id) { return location.origin + '/?post=' + encodeURIComponent(id); }
  function postParamUrl(id) {
    const params = new URLSearchParams(location.search);
    if (id) params.set('post', id); else params.delete('post');
    const query = params.toString();
    return location.pathname + (query ? '?' + query : '');
  }
  function syncPostParam(id) {
    try { history.replaceState(history.state, '', postParamUrl(id)); } catch (e) {}
  }
  // 딥링크로 바로 들어온 경우: 현재 항목을 목록으로 바꾸고 글 항목을 위에 쌓아
  // 뒤로가기 한 번으로 목록으로 돌아오게 합니다.
  function pushPostHistory(id, fromDeepLink) {
    try {
      if (fromDeepLink) history.replaceState({ gurumiPost: null }, '', postParamUrl(null));
      history.pushState({ gurumiPost: id }, '', postParamUrl(id));
    } catch (e) { syncPostParam(id); }
  }
  let deepLinkHandled = false;
  function openDeepLinkedPost() {
    if (deepLinkHandled) return;
    const id = new URLSearchParams(location.search).get('post');
    if (!id) { deepLinkHandled = true; return; }
    deepLinkHandled = true;
    if (!posts.some((p) => p.id === id)) {
      // 목록에 안 보이는 안내용 예시 글 주소도 열 수 있게 임시로 넣습니다.
      const sample = SAMPLE_POSTS.find((p) => p.id === id);
      if (sample) posts = [...posts, { ...sample, tags: sample.tags || [], isSample: true, bookmarked: bookmarks.includes(sample.id) }];
    }
    if (posts.some((p) => p.id === id)) openDetailModal(id, { fromDeepLink: true });
    else { syncPostParam(null); showToast('글을 찾을 수 없어요. 삭제됐거나 임시조치 중인 글일 수 있어요.'); }
  }

  async function openDetailModal(id, opts) {
    const post = posts.find((p) => p.id === id);
    if (!post) return;
    const modalEl = document.getElementById('detailModal');
    const alreadyOpen = currentDetailId === id && !modalEl.classList.contains('hidden');
    currentDetailId = id;
    // 새로 여는 경우에만 history를 쌓습니다. 댓글 등록 후 새로고침(alreadyOpen)과
    // 뒤로/앞으로가기(popstate)로 여는 경우는 쌓지 않습니다.
    if (!alreadyOpen && !(opts && opts.fromHistory)) pushPostHistory(id, !!(opts && opts.fromDeepLink));
    else if (alreadyOpen) syncPostParam(id);
    const isSample = !!post.isSample;

    const imageWrap = document.getElementById('detailImageWrap');
    const detailImage = document.getElementById('detailImage');
    if (post.image) {
      detailImage.src = post.image;
      detailImage.alt = post.title;
      imageWrap.classList.remove('hidden');
    } else {
      detailImage.removeAttribute('src');
      imageWrap.classList.add('hidden');
    }

    document.getElementById('detailCategory').textContent = post.category;
    document.getElementById('detailSampleBadge').classList.toggle('hidden', !isSample);
    document.getElementById('detailSampleNote').classList.toggle('hidden', !isSample);
    document.getElementById('detailTitle').textContent = post.title;
    document.getElementById('detailAuthor').textContent = post.author;
    document.getElementById('detailDate').textContent = post.date;
    document.getElementById('detailContent').textContent = post.content;

    const tagsWrap = document.getElementById('detailTags');
    tagsWrap.innerHTML = (post.tags || []).map((t) => `<span class="rounded-full bg-cream px-3 py-1 text-xs font-medium text-muted">#${escapeHtml(t)}</span>`).join('');

    document.getElementById('detailLikeBtn').classList.toggle('hidden', isSample);
    document.getElementById('detailReportBtn').classList.toggle('hidden', isSample || !!post.isMine);
    ['detailEditBtn','detailDeleteBtn'].forEach((bid)=>{const b=document.getElementById(bid); b.classList.toggle('hidden', !post.isMine); b.classList.toggle('inline-flex', !!post.isMine);});
    document.getElementById('detailLikeCount').textContent = post.likes;
    document.getElementById('detailBookmarkText').textContent = post.bookmarked ? '저장됨' : '저장하기';

    const commentsList = document.getElementById('detailCommentsList');
    const commentForm = document.getElementById('commentForm');
    commentForm.classList.toggle('hidden', isSample);

    if (isSample) {
      document.getElementById('detailCommentCount').textContent = '0';
      commentsList.innerHTML = '<li class="rounded-2xl bg-cream px-4 py-2.5 text-xs leading-relaxed text-muted">이 글은 안내용 예시 글이에요. 실제 이웃의 댓글은 새로 올라온 글에서 만나볼 수 있어요.</li>';
    } else {
      let comments = [];
      try { comments = (await api('/api/posts/' + id + '/comments')).comments || []; } catch (e) { showToast(e.message); }
      if (currentDetailId !== id) return;
      document.getElementById('detailCommentCount').textContent = comments.length;
      commentsList.innerHTML = comments.length
        ? comments.map((c) => `<li class="rounded-2xl bg-cream px-4 py-2.5 text-xs sm:text-sm"><div><span class="font-bold text-ink">${escapeHtml(c.display_name)}</span> <span class="ml-1.5 text-ink/90">${escapeHtml(c.body)}</span></div><div class="mt-1 flex gap-3">${c.can_delete || c.is_mine ? `<button type="button" data-delete-comment="${escapeHtml(c.id)}" class="min-h-[36px] px-1 text-xs font-semibold text-rose-600">삭제</button>` : ''}${c.can_report ? `<button type="button" data-report-comment="${escapeHtml(c.id)}" class="min-h-[36px] px-1 text-xs font-semibold text-muted">신고</button>` : ''}</div></li>`).join('')
        : '<li class="text-xs text-muted">아직 댓글이 없어요. 첫 댓글을 남겨보세요!</li>';
    }

    const modal = document.getElementById('detailModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    modal.setAttribute('aria-hidden', 'false');
    const closeBtn = document.getElementById('closeInstallModalBtn');
    if (closeBtn) closeBtn.focus();
  }

  function hideDetailModal() {
    const modal = document.getElementById('detailModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    modal.setAttribute('aria-hidden', 'true');
    currentDetailId = null;
  }
  function closeDetailModal() {
    const wasOpen = currentDetailId !== null;
    hideDetailModal();
    if (!wasOpen) return;
    // 글 열 때 쌓은 history 항목이 현재 항목이면 뒤로가기로 그 항목을 소비합니다.
    // 실제 닫힘 상태는 popstate가 주소와 맞춰 확정합니다.
    if (history.state && history.state.gurumiPost) { try { history.back(); return; } catch (e) {} }
    syncPostParam(null);
  }
  // 폰 뒤로가기/앞으로가기: 주소의 ?post= 값에 맞춰 글 창을 열고 닫습니다.
  window.addEventListener('popstate', () => {
    const id = new URLSearchParams(location.search).get('post');
    if (!id) { if (currentDetailId !== null) hideDetailModal(); return; }
    if (id === currentDetailId) return;
    if (posts.some((p) => p.id === id)) { openDetailModal(id, { fromHistory: true }); return; }
    const sample = SAMPLE_POSTS.find((p) => p.id === id);
    if (sample) {
      posts = [...posts, { ...sample, tags: sample.tags || [], isSample: true, bookmarked: bookmarks.includes(sample.id) }];
      openDetailModal(id, { fromHistory: true });
      return;
    }
    hideDetailModal();
  });

  const likeInFlight = new Set();
  async function toggleLike(id) {
    if (likeInFlight.has(id)) return;
    const target = posts.find((p) => p.id === id);
    if (target && target.isSample) {
      showToast('안내용 예시 글에는 좋아요를 남길 수 없어요 🙂');
      return;
    }
    if (!currentUser) return openLogin();
    likeInFlight.add(id);
    try {
      const d = await api('/api/posts/' + id + '/reaction', {});
      const post = posts.find((p) => p.id === id);
      if (!post) return;
      post.likes = d.count;
      post.liked = d.liked;
      renderPosts();
      if (currentDetailId === id) {
        document.getElementById('detailLikeCount').textContent = d.count;
        document.getElementById('detailLikeBtn').classList.toggle('font-bold', !!d.liked);
        document.getElementById('detailLikeBtn').classList.toggle('text-rose-500', !!d.liked);
      }
    } catch (e) { showToast(e.message); }
    finally { likeInFlight.delete(id); }
  }

  let authMode = 'login';
  // 비로그인 글쓰기 복귀 의도: 메모리 변수에 상수 하나만 보관한다(general/question/today).
  let pendingWriteIntent = null;
  // 로그인 창 세대: 창을 새로 열거나 사용자가 닫을 때마다 올려 늦은 응답을 구분한다.
  let authGeneration = 0;
  function resumePendingWrite(intent) {
    if (!['general', 'question', 'today'].includes(intent)) return;
    editingPostId = null;
    if (intent === 'general') openWriteModal();
    else if (intent === 'question') openWriteWith('질문·고민', '');
    else openWriteWith('일상·놀이', todayQ);
  }

  let resetToken = '';
  function setAuthMode(mode) {
    authMode = ['register','reset-request','reset-confirm'].includes(mode) ? mode : 'login';
    const registering = authMode === 'register';
    const resetting = authMode === 'reset-request' || authMode === 'reset-confirm';
    document.getElementById('loginEmail').closest('.relative').classList.toggle('hidden', authMode === 'reset-confirm');
    document.getElementById('loginPassword').closest('.relative').classList.remove('hidden');
    document.getElementById('recoveryCodeInputWrap').classList.toggle('hidden', authMode !== 'reset-request');
    document.getElementById('loginRecoveryCode').required = authMode === 'reset-request';
    document.getElementById('forgotPasswordBtn').classList.toggle('hidden', resetting || registering);
    document.getElementById('passwordHint').classList.toggle('hidden', authMode === 'login');
    document.getElementById('loginPassword').placeholder = authMode === 'login' ? '비밀번호' : '비밀번호 (10자 이상)';
    document.getElementById('loginEmail').required = authMode !== 'reset-confirm';
    document.getElementById('loginPassword').required = true;
    const ac=document.getElementById('ageConfirmWrap'); ac.classList.toggle('hidden', !registering); ac.classList.toggle('flex', registering);
    if (resetting) {
      showAuthMessage('');
      document.getElementById('authModalTitle').textContent = authMode === 'reset-request' ? '비밀번호 찾기' : '새 비밀번호 설정';
      document.getElementById('authModalDescription').textContent = authMode === 'reset-request'
        ? '가입 때 저장한 복구 코드와 새 비밀번호(10자 이상)를 입력해 주세요. 코드가 없으면 로그인된 기기의 계정 메뉴에서 재발급할 수 있어요.'
        : '새 비밀번호(10자 이상)를 입력해 주세요. 설정하면 모든 기기에서 로그아웃돼요.';
      document.getElementById('nicknameInputWrap').classList.add('hidden');
      document.getElementById('signupProfileFields').classList.add('hidden');
      const tc2=document.getElementById('termsConsentWrap'); tc2.classList.add('hidden'); tc2.classList.remove('flex');
      document.getElementById('authSubmitBtn').textContent = '비밀번호 바꾸기';
      document.getElementById('registerBtn').textContent = '로그인으로 돌아가기';
      document.getElementById('loginPassword').autocomplete = 'new-password';
      return;
    }
    showAuthMessage('');
    document.getElementById('authModalTitle').textContent = registering ? '새 계정 만들기' : '로그인';
    document.getElementById('authModalDescription').textContent = registering
      ? '이메일, 10자 이상의 비밀번호, 닉네임(2자 이상)을 입력하면 바로 가입할 수 있어요. 가입하면 비밀번호 복구 코드를 한 번 보여드려요.'
      : '가입한 이메일과 비밀번호를 입력해 주세요.';
    document.getElementById('nicknameInputWrap').classList.toggle('hidden', !registering);
    document.getElementById('loginNickname').classList.toggle('hidden', !registering);
    document.getElementById('loginNickname').required = registering;
    document.getElementById('signupProfileFields').classList.toggle('hidden', !registering);
    const tc=document.getElementById('termsConsentWrap'); tc.classList.toggle('hidden', !registering); tc.classList.toggle('flex', registering);
    document.getElementById('authSubmitBtn').textContent = registering ? '회원가입 완료' : '로그인';
    document.getElementById('loginPassword').autocomplete = registering ? 'new-password' : 'current-password';
    document.getElementById('registerBtn').textContent = registering ? '이미 계정이 있나요? 로그인' : '처음이신가요? 회원가입';
  }

  function openLogin(mode = 'login') {
    authGeneration++;
    pendingWriteIntent = null;
    clearRecoveryCodePanel();
    setAuthMode(mode);
    const modal = document.getElementById('loginModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    modal.setAttribute('aria-hidden', 'false');
    const closeBtn = document.getElementById('closeInstallModalBtn');
    if (closeBtn) closeBtn.focus();
    (mode === 'reset-confirm' ? document.getElementById('loginPassword') : document.getElementById('loginEmail')).focus();
  }

  function showAuthMessage(message, isError = true) {
    const el = document.getElementById('authMessage');
    el.textContent = message;
    el.classList.toggle('hidden', !message);
    el.classList.toggle('text-red-700', isError);
    el.classList.toggle('text-forest', !isError);
  }

  let recoveryPanelNext = null;
  function showRecoveryCode(code, title, next) {
    recoveryPanelNext = next || null;
    document.getElementById('authModalTitle').textContent = title;
    document.getElementById('authModalDescription').textContent = '비밀번호를 잊었을 때 쓰는 복구 코드예요.';
    document.getElementById('recoveryCodeValue').textContent = code;
    document.getElementById('loginForm').classList.add('hidden');
    document.getElementById('recoveryCodePanel').classList.remove('hidden');
    const modal = document.getElementById('loginModal');
    modal.classList.remove('hidden'); modal.classList.add('flex');
  }
  function clearRecoveryCodePanel() {
    document.getElementById('recoveryCodeValue').textContent = '';
    document.getElementById('recoveryCodePanel').classList.add('hidden');
    document.getElementById('loginForm').classList.remove('hidden');
    recoveryPanelNext = null;
  }
  function hideRecoveryCodePanel() {
    const next = recoveryPanelNext;
    clearRecoveryCodePanel();
    if (next) next();
  }
  // 사용자가 로그인 창을 닫는 모든 경로(닫기 버튼·바깥 클릭·ESC)가 여기를 거친다.
  // 복구 코드 패널이 보이는 상태에서 닫으면 코드와 콜백을 버리고 재발급 안내를 띄운다.
  function dismissAuthModal() {
    authGeneration++;
    pendingWriteIntent = null;
    const panelVisible = !document.getElementById('recoveryCodePanel').classList.contains('hidden');
    clearRecoveryCodePanel();
    const modal = document.getElementById('loginModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    modal.setAttribute('aria-hidden', 'true');
    if (panelVisible) showToast('복구 코드를 저장하지 못했다면 로그인 후 계정 메뉴에서 재발급해 주세요.');
  }

  async function auth(action) {
    const value = (id) => document.getElementById(id).value.trim();
    const submit = document.getElementById('authSubmitBtn');
    if (submit.disabled) return;
    const gen = authGeneration;
    submit.disabled = true;
    submit.textContent = '처리 중...';
    showAuthMessage('');
    try {
      if (action === 'register' && !document.getElementById('ageConfirm').checked) { showAuthMessage('만 14세 이상인 경우에만 가입할 수 있어요.'); submit.disabled=false; submit.textContent='회원가입 완료'; return; }
      if (action === 'register' && !document.getElementById('termsConsent').checked) { showAuthMessage('이용약관과 개인정보처리방침에 동의해 주세요.'); submit.disabled=false; submit.textContent='회원가입 완료'; return; }
      if (action === 'reset-request' || action === 'reset-confirm') {
        const endpoint = action === 'reset-request' ? '/api/auth/reset-password-with-recovery-code' : '/api/auth/reset-password';
        const payload2 = action === 'reset-request'
          ? { email: value('loginEmail'), recoveryCode: value('loginRecoveryCode'), password: document.getElementById('loginPassword').value }
          : { token: resetToken, password: document.getElementById('loginPassword').value };
        const d2 = await api(endpoint, payload2);
        const staleReset = gen !== authGeneration;
        resetToken = '';
        history.replaceState(null, '', location.pathname);
        if (staleReset) {
          // 창을 닫았거나 다시 연 뒤 도착한 응답: 새 창의 입력·모드는 건드리지 않는다.
          // 다만 새 복구 코드는 한 번만 보여주므로 패널은 표시하고, 복귀 의도는 버린다.
          pendingWriteIntent = null;
          if (d2.recoveryCode) {
            showRecoveryCode(d2.recoveryCode, '새 복구 코드를 저장해 주세요', () => {
              setAuthMode('login');
              showAuthMessage('비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.', false);
            });
          } else {
            showToast('비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.');
          }
          return;
        }
        document.getElementById('loginForm').reset();
        if (d2.recoveryCode) {
          // 복귀 의도는 유지한다. 코드 확인 후 로그인 화면에서 재로그인하면 글쓰기로 복귀한다.
          showRecoveryCode(d2.recoveryCode, '새 복구 코드를 저장해 주세요', () => {
            setAuthMode('login');
            showAuthMessage('비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.', false);
          });
        } else {
          setAuthMode('login');
          showAuthMessage('비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.', false);
        }
        return;
      }
      const payload = { email: value('loginEmail'), password: document.getElementById('loginPassword').value };
      if (action === 'register') {
        payload.displayName = value('loginNickname');
        payload.ageConfirmed = document.getElementById('ageConfirm').checked;
        payload.demographicsConsent = document.getElementById('profileConsent').checked;
        payload.ageGroup = value('profileAge');
        payload.petName = value('petName');
        payload.petSpecies = document.getElementById('petSpecies').value;
        payload.petBreed = value('petBreed');
        payload.petAgeGroup = document.getElementById('petAge').value;
      }
      const d = await api('/api/auth/' + action, payload);
      if (!d.user || !d.user.display_name) throw new Error('서버 응답을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      const stale = gen !== authGeneration;
      currentUser = d.user.display_name;
      isAdmin = !!d.isAdmin;
      updateAuthUI();
      if (stale) {
        // 늦은 성공 응답: 로그인 상태와 토스트만 반영하고 새 창은 건드리지 않는다.
        // 가입 복구 코드는 한 번만 보여주므로 패널은 표시한다. 복귀 의도는 버린다.
        pendingWriteIntent = null;
        if (d.recoveryCode) {
          showRecoveryCode(d.recoveryCode, '복구 코드를 저장해 주세요', () => {
            const modal = document.getElementById('loginModal');
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            showToast(currentUser + '님, 환영해요! 🐾');
          });
        } else {
          showToast(currentUser + '님, 환영해요! 🐾');
        }
        return;
      }
      // 복귀 의도는 먼저 꺼내고 비운 뒤 창을 닫는다.
      const intent = pendingWriteIntent;
      pendingWriteIntent = null;
      document.getElementById('loginForm').reset();
      setAuthMode('login');
      showAuthMessage('');
      if (d.recoveryCode) {
        // 가입: 코드 확인 전에는 글쓰기를 열지 않고, 확인 콜백에서 복귀한다.
        showRecoveryCode(d.recoveryCode, '복구 코드를 저장해 주세요', () => {
          const modal = document.getElementById('loginModal');
          modal.classList.add('hidden');
          modal.classList.remove('flex');
          if (intent) resumePendingWrite(intent);
          else showToast(currentUser + '님, 환영해요! 🐾');
        });
      } else {
        const modal = document.getElementById('loginModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        if (intent) resumePendingWrite(intent);
        else showToast(currentUser + '님, 환영해요! 🐾');
      }
    } catch (e) {
      // 늦은 실패 응답은 새 창에 쓰지 않고 토스트로만 알린다. 같은 창의 실패는 복귀 의도를 유지한다.
      if (gen !== authGeneration) showToast(e.message || '요청을 처리하지 못했습니다.');
      else showAuthMessage(e.message || '회원가입 요청을 처리하지 못했습니다.');
    } finally {
      submit.disabled = false;
      submit.textContent = authMode === 'register' ? '회원가입 완료' : (authMode === 'reset-request' || authMode === 'reset-confirm') ? '비밀번호 바꾸기' : '로그인';
    }
  }

  function toggleBookmark(id) {
    const post = posts.find((p) => p.id === id);
    if (!post) return;
    post.bookmarked = !post.bookmarked;
    bookmarks = posts.filter((p) => p.bookmarked).map((p) => p.id);
    try { localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bookmarks)); } catch (e) {}
    renderPosts();
    showToast(post.bookmarked ? '이야기를 저장했어요 🔖' : '저장을 해제했어요');
    if (currentDetailId === id) {
      document.getElementById('detailBookmarkText').textContent = post.bookmarked ? '저장됨' : '저장하기';
    }
  }

  function updateHealthWarning(){ const w=document.getElementById('healthWarning'); if(w) w.classList.toggle('hidden', document.getElementById('postCategory').value !== '건강·영양'); }
  document.getElementById('postCategory').addEventListener('change', updateHealthWarning);
  document.getElementById('detailEditBtn').addEventListener('click', () => {
    const post = posts.find((x) => x.id === currentDetailId); if (!post) return;
    editingPostId = post.id; closeDetailModal(); openWriteModal();
    document.getElementById('postCategory').value = post.category;
    document.getElementById('postTitle').value = post.title;
    document.getElementById('postContent').value = post.content;
    resetPhotoState();
    currentPhotoId = post.imageId || null;
    if (currentPhotoId) setPhotoPreview('/api/images/' + currentPhotoId);
    updateHealthWarning();
  });
  let detailDeleteInFlight = false;
  document.getElementById('detailDeleteBtn').addEventListener('click', async (e) => {
    const id = currentDetailId; if (!id || detailDeleteInFlight) return;
    if (!window.confirm('이 글을 삭제할까요? 댓글·좋아요도 함께 삭제되며 되돌릴 수 없어요.')) return;
    detailDeleteInFlight = true; e.currentTarget.disabled = true;
    try { await api('/api/posts', { id }, 'DELETE'); closeDetailModal(); await loadPosts(); showToast('글을 삭제했어요.'); }
    catch (err) { showToast(err.message); }
    finally { detailDeleteInFlight = false; e.currentTarget.disabled = false; }
  });
  // ---------------- PWA: 홈 화면에 앱으로 설치 ----------------
  let deferredInstallPrompt = null;
  const INSTALL_BUTTON_IDS = ['installAppBtn', 'mobileInstallBtn'];

  function isStandaloneMode() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }

  function updateInstallUI() {
    const installed = isStandaloneMode();
    INSTALL_BUTTON_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', installed);
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updateInstallUI();
    showToast('앱이 홈 화면에 설치되었어요! 📲');
  });

  function openInstallModal() {
    const modal = document.getElementById('installModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    modal.setAttribute('aria-hidden', 'false');
    const closeBtn = document.getElementById('closeInstallModalBtn');
    if (closeBtn) closeBtn.focus();
  }

  function closeInstallModal() {
    const modal = document.getElementById('installModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    modal.setAttribute('aria-hidden', 'true');
  }

  async function handleInstallClick() {
    document.getElementById('mobileMenu').classList.add('hidden');
    if (isStandaloneMode()) {
      showToast('이미 앱으로 설치되어 있어요 🐾');
      return;
    }
    if (deferredInstallPrompt) {
      const promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      promptEvent.prompt();
      try {
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          showToast('앱 설치를 시작했어요 📲');
        } else {
          openInstallModal();
        }
      } catch (e) { openInstallModal(); }
      return;
    }
    openInstallModal();
  }

  // 입력값 확인 및 빠른 지우기: 비밀번호는 기본적으로 가리고 사용자가 직접 표시 전환
  document.getElementById('togglePasswordVisibility').addEventListener('click', () => {
    const input = document.getElementById('loginPassword');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    const button = document.getElementById('togglePasswordVisibility');
    button.textContent = visible ? '숨기기' : '보기';
    button.setAttribute('aria-pressed', String(visible));
    input.focus();
  });
  document.querySelectorAll('[data-clear-input]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.clearInput);
      if (!input) return;
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
  });

  // 이벤트 바인딩
  updateAuthUI();
  updateCategoryTabsUI();
  updateInstallUI();
  if (window.matchMedia) {
    const mq = window.matchMedia('(display-mode: standalone)');
    if (mq.addEventListener) mq.addEventListener('change', updateInstallUI);
  }
  api('/api/auth/me').then((d) => { currentUser = d.user ? d.user.display_name : ''; isAdmin = !!d.isAdmin; updateAuthUI(); }).catch(() => {});
  buildPosts();
  renderPosts();
  loadPosts();

  INSTALL_BUTTON_IDS.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', handleInstallClick);
  });
  document.getElementById('closeInstallModal').addEventListener('click', closeInstallModal);
  document.getElementById('closeInstallModalBtn').addEventListener('click', closeInstallModal);
  document.getElementById('installModal').addEventListener('click', (e) => {
    if (e.target.id === 'installModal') closeInstallModal();
  });

  document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    document.getElementById('mobileMenu').classList.toggle('hidden');
  });
  document.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      document.getElementById('mobileMenu').classList.add('hidden');
    });
  });

  ['headerWriteBtn', 'mobileWriteBtn', 'communityWriteBtn', 'emptyWriteBtn', 'bannerJoinBtn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => {
      document.getElementById('mobileMenu').classList.add('hidden');
      openWriteModal();
    });
  });

  const QUESTIONS=['오늘 산책에서 가장 기억에 남는 순간은?','우리 아이가 제일 좋아하는 간식은 무엇인가요?','처음 키울 때 가장 어려웠던 점은?','요즘 우리 아이의 귀여운 습관은?','산책 코스를 고를 때 무엇을 먼저 보세요?','털 관리, 다들 어떻게 하고 계세요?','우리 아이와 처음 만난 날을 기억하세요?'];
  const todayQ=QUESTIONS[Math.floor(Date.now()/86400000)%QUESTIONS.length];
  const tqEl=document.getElementById('todayQuestion'); if(tqEl) tqEl.textContent=todayQ;
  function openWriteWith(category,title,intent){ if(!currentUser){ showToast('글을 쓰려면 먼저 로그인해 주세요.'); openLogin(); if(intent==='question'||intent==='today') pendingWriteIntent=intent; return; } openWriteModal(); document.getElementById('postCategory').value=category; if(title) document.getElementById('postTitle').value=title; }
  const hq=document.getElementById('heroQuestionBtn'); if(hq) hq.addEventListener('click',()=>openWriteWith('질문·고민','','question'));
  const tq=document.getElementById('todayQuestionBtn'); if(tq) tq.addEventListener('click',()=>openWriteWith('일상·놀이',todayQ,'today'));
  let reportTargetType = '', reportTargetId = '', reportPostId = '';
  function openReportModal(type,targetId,postId=''){
    if(!currentUser){ showToast('일반 신고는 로그인 후 가능해요. 로그인 없이 권리 침해 신고는 gurumiday.help@gmail.com 으로 보내 주세요.'); return openLogin(); }
    reportTargetType=type;reportTargetId=targetId;reportPostId=postId||(type==='post'?targetId:currentDetailId);
    document.getElementById('reportForm').reset();
    document.getElementById('reportModalDescription').textContent=type==='comment'?'신고할 댓글과 사유를 확인해 주세요.':'운영 규칙에 어긋나는 게시글을 알려주세요.';
    const modal=document.getElementById('reportModal');modal.classList.remove('hidden');modal.classList.add('flex');
  }
  function closeReportModal(){
    const modal=document.getElementById('reportModal');modal.classList.add('hidden');modal.classList.remove('flex');
    reportTargetType='';reportTargetId='';reportPostId='';
  }
  document.getElementById('detailReportBtn').addEventListener('click',()=>{if(currentDetailId)openReportModal('post',currentDetailId);});
  document.getElementById('detailCopyLinkBtn').addEventListener('click', async () => {
    if (!currentDetailId) return;
    const url = postUrl(currentDetailId);
    try { await navigator.clipboard.writeText(url); showToast('글 주소를 복사했어요.'); return; } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = url; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const copied = document.execCommand('copy');
      ta.remove();
      showToast(copied ? '글 주소를 복사했어요.' : '복사가 안 되면 주소창의 주소를 길게 눌러 복사해 주세요.');
    } catch (e) { showToast('복사가 안 되면 주소창의 주소를 길게 눌러 복사해 주세요.'); }
  });
  document.getElementById('closeReportModal').addEventListener('click',closeReportModal);
  document.getElementById('cancelReportBtn').addEventListener('click',closeReportModal);
  document.getElementById('reportModal').addEventListener('click',e=>{if(e.target.id==='reportModal')closeReportModal();});
  let reportInFlight=false;
  document.getElementById('reportForm').addEventListener('submit',async e=>{
    e.preventDefault();if(!reportTargetType||!reportTargetId||reportInFlight)return;reportInFlight=true;
    const payload={reason:document.getElementById('reportReason').value,detail:document.getElementById('reportDetail').value.trim()};
    const submit=e.currentTarget.querySelector('button[type="submit"]');submit.disabled=true;
    try{
      const endpoint=reportTargetType==='comment'?'/api/posts/'+reportPostId+'/comments':'/api/posts/'+reportTargetId+'/report';
      const body=reportTargetType==='comment'?{...payload,action:'report',commentId:reportTargetId}:payload;
      const d=await api(endpoint,body);closeReportModal();showToast(d.already?'이미 신고한 내용이에요.':'신고가 접수됐어요. 확인 후 조치할게요.');
    }catch(err){showToast(err.message);}finally{submit.disabled=false;reportInFlight=false;}
  });
  document.getElementById('closeWriteModal').addEventListener('click', closeWriteModal);
  document.getElementById('cancelWriteBtn').addEventListener('click', closeWriteModal);
  document.getElementById('closeDetailModal').addEventListener('click', closeDetailModal);

  document.getElementById('writeModal').addEventListener('click', (e) => {
    if (e.target.id === 'writeModal') closeWriteModal();
  });
  document.getElementById('detailModal').addEventListener('click', (e) => {
    if (e.target.id === 'detailModal') closeDetailModal();
  });
  document.getElementById('loginModal').addEventListener('click', (e) => {
    if (e.target.id === 'loginModal') dismissAuthModal();
  });

  let pendingAccountAction='';
  function openAccountModal(){
    document.getElementById('accountModalUser').textContent=currentUser+'님, 계정 설정을 선택해 주세요.';
    document.getElementById('accountMenuActions').classList.remove('hidden');document.getElementById('accountActionForm').classList.add('hidden');
    document.getElementById('accountPassword').value='';document.getElementById('accountDeleteConfirm').checked=false;pendingAccountAction='';
    const modal=document.getElementById('accountModal');modal.classList.remove('hidden');modal.classList.add('flex');
  }
  function closeAccountModal(){
    const modal=document.getElementById('accountModal');modal.classList.add('hidden');modal.classList.remove('flex');
    const pw=document.getElementById('accountPassword');pw.value='';pw.type='password';document.getElementById('toggleAccountPassword').textContent='보기';pendingAccountAction='';
  }
  document.getElementById('authBtn').addEventListener('click',()=>{if(!currentUser)return openLogin();openAccountModal();});
  document.getElementById('closeAccountModal').addEventListener('click',closeAccountModal);
  document.getElementById('accountModal').addEventListener('click',e=>{if(e.target.id==='accountModal')closeAccountModal();});
  document.querySelectorAll('[data-account-action]').forEach(button=>button.addEventListener('click',async()=>{
    const action=button.dataset.accountAction;
    if(action==='logout'){
      button.disabled=true;try{await api('/api/auth/logout',{});currentUser='';isAdmin=false;updateAuthUI();closeAccountModal();showToast('로그아웃 되었어요.');}
      catch(err){showToast(err.message);}finally{button.disabled=false;}return;
    }
    pendingAccountAction=action;document.getElementById('accountMenuActions').classList.add('hidden');document.getElementById('accountActionForm').classList.remove('hidden');
    document.getElementById('accountPassword').value='';document.getElementById('accountDeleteConfirm').checked=false;
    document.getElementById('accountDeleteConfirmWrap').classList.toggle('hidden',action!=='delete-account');
    const desc={
      'delete-optional-info':'현재 비밀번호를 입력하면 연령대·성별·직업·지역 및 선택 동의로 저장된 보호자·반려동물 정보를 삭제합니다. 계정과 게시글은 유지됩니다.',
      'delete-account':'회원 탈퇴를 진행합니다. 계정과 게시글·댓글·사진 등 연결된 정보가 삭제되며 되돌릴 수 없습니다. 서버 데이터베이스 백업에는 삭제 전 상태가 최대 7일 남을 수 있고, 이 기기 브라우저에 저장된 루틴 기록은 탈퇴해도 지워지지 않으니 필요하면 브라우저 사이트 데이터를 지워 주세요.',
      'reissue-recovery-code':'현재 비밀번호를 확인한 뒤 새 복구 코드를 발급합니다. 기존 복구 코드는 즉시 사용할 수 없게 됩니다.'
    };
    document.getElementById('accountActionDescription').textContent=desc[action]||'현재 비밀번호를 입력해 주세요.';
    document.getElementById('accountActionMessage').classList.add('hidden');
    document.getElementById('accountActionSubmit').textContent=action==='delete-account'?'회원 탈퇴 진행':action==='reissue-recovery-code'?'복구 코드 재발급':'선택정보 삭제';
    document.getElementById('accountPassword').focus();
  }));
  document.getElementById('accountActionCancel').addEventListener('click',()=>{
    document.getElementById('accountActionForm').classList.add('hidden');document.getElementById('accountMenuActions').classList.remove('hidden');
    document.getElementById('accountPassword').value='';pendingAccountAction='';
  });
  document.getElementById('toggleAccountPassword').addEventListener('click',()=>{
    const input=document.getElementById('accountPassword');input.type=input.type==='password'?'text':'password';
    document.getElementById('toggleAccountPassword').textContent=input.type==='password'?'보기':'숨기기';
  });
  let accountActionInFlight=false;
  document.getElementById('accountActionForm').addEventListener('submit',async e=>{
    e.preventDefault();if(!pendingAccountAction||accountActionInFlight)return;accountActionInFlight=true;
    if(pendingAccountAction==='delete-account'&&!document.getElementById('accountDeleteConfirm').checked){
      const msg=document.getElementById('accountActionMessage');msg.textContent='탈퇴에 따른 데이터 삭제 내용을 확인해 주세요.';msg.classList.remove('hidden');accountActionInFlight=false;return;
    }
    const submit=document.getElementById('accountActionSubmit');submit.disabled=true;
    try{
      if(pendingAccountAction==='reissue-recovery-code'){
        const d=await api('/api/auth/reissue-recovery-code',{password:document.getElementById('accountPassword').value});closeAccountModal();
        showRecoveryCode(d.recoveryCode,'새 복구 코드를 저장해 주세요',()=>{const modal=document.getElementById('loginModal');modal.classList.add('hidden');modal.classList.remove('flex');});
      }else{
        const deleting=pendingAccountAction==='delete-account';
        await api('/api/auth/'+(deleting?'delete-account':'delete-optional-info'),{password:document.getElementById('accountPassword').value});closeAccountModal();
        if(deleting){currentUser='';isAdmin=false;updateAuthUI();await loadPosts();showToast('탈퇴가 완료됐어요.');}else showToast('선택정보를 삭제했어요.');
      }
    }catch(err){const msg=document.getElementById('accountActionMessage');msg.textContent=err.message||'요청을 처리하지 못했습니다.';msg.classList.remove('hidden');}
    finally{submit.disabled=false;accountActionInFlight=false;}
  });
  document.getElementById('closeLoginModal').addEventListener('click', dismissAuthModal);
  document.getElementById('cancelLoginBtn').addEventListener('click', dismissAuthModal);
  document.getElementById('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    auth(authMode);
  });
  document.getElementById('registerBtn').addEventListener('click', () => {
    setAuthMode(authMode === 'login' ? 'register' : 'login');
  });
  document.getElementById('forgotPasswordBtn').addEventListener('click', () => setAuthMode('reset-request'));
  document.getElementById('confirmRecoveryCodeBtn').addEventListener('click', hideRecoveryCodePanel);
  document.getElementById('copyRecoveryCodeBtn').addEventListener('click', async () => {
    const code = document.getElementById('recoveryCodeValue').textContent;
    try { await navigator.clipboard.writeText(code); showToast('복구 코드를 복사했어요. 안전한 곳에 붙여넣어 저장해 주세요.'); }
    catch (e) { showToast('복사가 안 되면 코드를 길게 눌러 직접 복사해 주세요.'); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const closeIfOpen = (id, fn) => { const m=document.getElementById(id); if (m && !m.classList.contains('hidden')) { fn(); return true; } return false; };
    if (closeIfOpen('reportModal', closeReportModal)) return;
    if (closeIfOpen('accountModal', closeAccountModal)) return;
    if (closeIfOpen('writeModal', closeWriteModal)) return;
    if (closeIfOpen('detailModal', closeDetailModal)) return;
    closeIfOpen('loginModal', dismissAuthModal);
  });
  // 메일 링크(?reset=토큰)로 들어오면 새 비밀번호 화면을 바로 엽니다.
  const resetParam = new URLSearchParams(location.search).get('reset');
  if (resetParam) { resetToken = resetParam; openLogin('reset-confirm'); }

  function applySearchQuery(value) {
    searchQuery = value;
    if (searchQuery.trim()) {
      activeCategory = '전체';
      savedOnly = false;
      const sb = document.getElementById('savedOnlyBtn');
      if (sb) sb.classList.remove('border-forest', 'text-forest', 'bg-sage');
      updateCategoryTabsUI();
    }
    renderPosts();
  }
  document.getElementById('searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    applySearchQuery(document.getElementById('searchInput').value);
    document.getElementById('community').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('searchInput').addEventListener('input', (e) => {
    applySearchQuery(e.target.value);
  });

  document.getElementById('clearSearchBtn').addEventListener('click', () => {
    searchQuery = '';
    document.getElementById('searchInput').value = '';
    renderPosts();
  });

  document.querySelectorAll('.quick-tag').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = '전체';
      savedOnly = false;
      const sb = document.getElementById('savedOnlyBtn');
      if (sb) sb.classList.remove('border-forest', 'text-forest', 'bg-sage');
      updateCategoryTabsUI();
      searchQuery = btn.dataset.keyword;
      document.getElementById('searchInput').value = searchQuery;
      renderPosts();
      document.getElementById('community').scrollIntoView({ behavior: 'smooth' });
    });
  });

  document.querySelectorAll('.topic-card').forEach((card) => {
    card.addEventListener('click', () => {
      searchQuery = '';
      savedOnly = false;
      document.getElementById('searchInput').value = '';
      const sb2 = document.getElementById('savedOnlyBtn');
      if (sb2) sb2.classList.remove('border-forest', 'text-forest', 'bg-sage');
      activeCategory = card.dataset.category;
      updateCategoryTabsUI();
      renderPosts();
      document.getElementById('community').scrollIntoView({ behavior: 'smooth' });
    });
  });

  document.getElementById('viewAllTopicsBtn').addEventListener('click', () => {
    activeCategory = '전체';
    searchQuery = '';
    savedOnly = false;
    document.getElementById('searchInput').value = '';
    const savedBtn2 = document.getElementById('savedOnlyBtn');
    if (savedBtn2) savedBtn2.classList.remove('border-forest', 'text-forest', 'bg-sage');
    updateCategoryTabsUI();
    renderPosts();
    document.getElementById('community').scrollIntoView({ behavior: 'smooth' });
  });

  document.querySelectorAll('.cat-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCategory = tab.dataset.cat;
      updateCategoryTabsUI();
      renderPosts();
    });
  });

  document.getElementById('savedOnlyBtn').addEventListener('click', (e) => {
    savedOnly = !savedOnly;
    e.currentTarget.classList.toggle('border-forest', savedOnly);
    e.currentTarget.classList.toggle('text-forest', savedOnly);
    e.currentTarget.classList.toggle('bg-sage', savedOnly);
    renderPosts();
  });

  document.getElementById('sortSelect').addEventListener('change', (e) => {
    sortBy = e.target.value;
    renderPosts();
  });

  document.getElementById('resetAllFiltersBtn').addEventListener('click', () => {
    activeCategory = '전체';
    searchQuery = '';
    savedOnly = false;
    document.getElementById('searchInput').value = '';
    const savedBtn = document.getElementById('savedOnlyBtn');
    savedBtn.classList.remove('border-forest', 'text-forest', 'bg-sage');
    updateCategoryTabsUI();
    renderPosts();
  });

  const toggleMorePostsBtn = document.getElementById('toggleMorePostsBtn');
  if (toggleMorePostsBtn) toggleMorePostsBtn.addEventListener('click', () => {
    const total = getFilteredPosts().length;
    visiblePostLimit = visiblePostLimit >= total ? 6 : visiblePostLimit + 6;
    renderPosts();
    if (visiblePostLimit === 6) document.getElementById('community').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('postsGrid').addEventListener('click', (e) => {
    const actionBtn = e.target.closest('button[data-action]');
    if (actionBtn) {
      e.stopPropagation();
      const { action, id } = actionBtn.dataset;
      if (action === 'like') toggleLike(id);
      if (action === 'bookmark') toggleBookmark(id);
      return;
    }
    const card = e.target.closest('article[data-id]');
    if (card) {
      openDetailModal(card.dataset.id);
    }
  });

  document.getElementById('detailLikeBtn').addEventListener('click', () => {
    if (currentDetailId) toggleLike(currentDetailId);
  });
  document.getElementById('detailBookmarkBtn').addEventListener('click', () => {
    if (currentDetailId) toggleBookmark(currentDetailId);
  });

  let commentInFlight = false;
  document.getElementById('commentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (commentInFlight) return;
    const id = currentDetailId;
    const input = document.getElementById('commentInput');
    const text = input.value.trim();
    if (!id || !text) return;
    const target = posts.find((p) => p.id === id);
    if (target && target.isSample) return;
    if (!currentUser) return openLogin();
    commentInFlight = true;
    const submit = e.currentTarget.querySelector('button[type="submit"]');
    const originalLabel = submit.textContent;
    submit.disabled = true; submit.textContent = '등록 중...';
    try {
      const d = await api('/api/posts/' + id + '/comments', { body: text });
      input.value = '';
      await loadPosts();
      await openDetailModal(id);
      showToast(d.duplicate ? '이미 등록된 댓글이에요 💬' : '댓글을 남겼어요 💬');
    } catch (err) { showToast(err.message); }
    finally { commentInFlight = false; submit.disabled = false; submit.textContent = originalLabel; }
  });

  document.getElementById('detailCommentsList').addEventListener('click', async (e) => {
    const reportBtn=e.target.closest('button[data-report-comment]');
    if(reportBtn&&currentDetailId){openReportModal('comment',reportBtn.dataset.reportComment,currentDetailId);return;}
    const btn=e.target.closest('button[data-delete-comment]');
    if(!btn||!currentDetailId||btn.disabled)return;
    if(!confirm('이 댓글을 삭제할까요?'))return;
    btn.disabled=true;
    try{
      await api('/api/posts/'+currentDetailId+'/comments',{id:btn.dataset.deleteComment},'DELETE');
      await loadPosts();await openDetailModal(currentDetailId);showToast('댓글을 삭제했어요.');
    }catch(err){showToast(err.message);btn.disabled=false;}
  });

  document.getElementById('postPhoto').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { showToast('JPG·PNG·WebP 사진만 올릴 수 있어요.'); e.target.value=''; return; }
    pendingPhotoFile = file; removeCurrentPhoto = false;
    setPhotoPreview(URL.createObjectURL(file));
  });
  document.getElementById('removePhotoBtn').addEventListener('click', () => {
    pendingPhotoFile = null;
    if (currentPhotoId) removeCurrentPhoto = true;
    document.getElementById('postPhoto').value = '';
    setPhotoPreview(null);
  });
  let writeInFlight = false;
  document.getElementById('writeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (writeInFlight) return;
    writeInFlight = true;
    const submit = e.currentTarget.querySelector('button[type="submit"]');
    const originalLabel = submit.textContent;
    submit.disabled = true; submit.textContent = editingPostId ? '수정 중...' : '등록 중...';
    const value = (id) => document.getElementById(id).value.trim();
    try {
      const payload={ category: value('postCategory'), title: value('postTitle'), body: value('postContent') };
      if (pendingPhotoFile) payload.imageId = await uploadPhoto(pendingPhotoFile);
      else if (editingPostId && removeCurrentPhoto) payload.imageId = null;
      let result;
      if (editingPostId) result = await api('/api/posts', { id: editingPostId, ...payload }, 'PATCH'); else result = await api('/api/posts', payload);
      e.target.reset();
      closeWriteModal();
      activeCategory = '전체';
      updateCategoryTabsUI();
      await loadPosts();
      showToast(result && result.duplicate ? '이미 등록된 글이에요 🐾' : '소중한 이야기가 저장되었어요! 🐾');
    } catch (err) { showToast(err.message); }
    finally { writeInFlight = false; submit.disabled = false; submit.textContent = originalLabel; }
  });

  // ---------------- PWA: Service Worker 등록 ----------------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch((err) => {
        console.warn('Service Worker registration failed:', err);
      });
    });
  }
})();

// 오늘 하루 루틴 기록 (이 기기 기록만, 포인트·연속 기록 없음)
// 건강 진단이 아니라 평소와 다른 모습을 알아차리는 기록
(function(){
  function dayKey(d){return 'pogeun-routine-'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function load(d){try{return JSON.parse(localStorage.getItem(dayKey(d)))||{}}catch(e){return{}}}
  var today=new Date(); var editingDate=new Date(today); var key=dayKey(today); var state=load(today);
  var selectedDate=null; var deleteArmed=false; var pendingImport=null;
  var viewYear=today.getFullYear(), viewMonth=today.getMonth();
  function isToday(d){return dayKey(d)===dayKey(today);}
  function dateLabel(d){return isToday(d)?'오늘':(d.getMonth()+1)+'월 '+d.getDate()+'일';}
  function existingRecordKeys(){var keys=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^pogeun-routine-\d{4}-\d{2}-\d{2}$/.test(k)){try{if(hasRecord(JSON.parse(localStorage.getItem(k))||{}))keys.push(k);}catch(e){}}}return keys;}
  var lastNoticeKey=null;
  var labels={appetite:'식욕이',energy:'활력이',stool:'배변이',vomit:'구토가'}; var condKeys=['appetite','energy','stool'];
  var detailOptions={appetite:['조금 남김','반 이상 남김','안 먹음'],stool:['무름','설사','안 쌈','색 이상'],vomit:['1회','2회 이상','거품','사료'],energy:['적음','축 처짐']};
  var concernDetails={appetite:['안 먹음'],stool:['설사','색 이상'],vomit:['2회 이상'],energy:['축 처짐']};
  var activeCond=null;
  var CONSULT_URGENT='이 기록은 진단이 아니에요. 하루 더 지켜보지 말고, 미루지 말고 수의사에게 상담해 보세요. 호흡이 힘들거나 쓰러지는 등 응급으로 보이면 즉시 동물병원에 가세요.';
  var CONSULT_WATCH='이 기록은 진단이 아니에요. 걱정이 이어지거나 심해지면 수의사에게 상담해 보세요.';
  function detailText(s,k){return s[k+'Detail']?('('+s[k+'Detail']+')'):'';}
  function hasConcern(s){return Object.keys(concernDetails).some(function(k){return s[k]==='diff'&&concernDetails[k].indexOf(s[k+'Detail'])>=0;});}
  function hasRecord(s){return ['walk','meal','water'].some(function(k){return !!s[k]})||Object.keys(labels).some(function(k){return s[k]==='same'||s[k]==='diff'})||!!(s.memo&&String(s.memo).trim());}
  function save(){try{Object.keys(labels).forEach(function(k){if(state[k]!=='diff')delete state[k+'Detail'];});Object.keys(state).forEach(function(k){if(!state[k])delete state[k]});if(!state.walk)delete state.walkMin;if(hasRecord(state))localStorage.setItem(key,JSON.stringify(state));else localStorage.removeItem(key);}catch(e){}}
  function render(){
    var titleEl=document.getElementById('routineTitle');
    if(titleEl)titleEl.textContent=isToday(editingDate)?'🐾 오늘 하루 루틴 기록':'🐾 '+dateLabel(editingDate)+' 기록 수정 중';
    var banner=document.getElementById('routineEditBanner');
    if(banner){banner.classList.toggle('hidden',isToday(editingDate));var bt=document.getElementById('routineEditBannerText');if(bt)bt.textContent=dateLabel(editingDate)+' 기록을 수정하고 있어요. 체크하면 그 날짜에 저장돼요.';}
    document.querySelectorAll('.routine-btn').forEach(function(b){
      var on=!!state[b.dataset.routine];
      b.setAttribute('aria-pressed', on?'true':'false');
      b.style.background=on?'#EAF3EC':''; b.style.borderColor=on?'#4A7C59':'';
    });
    var allSame=condKeys.every(function(k){return state[k]==='same'}) && state.vomit!=='diff';
    var allBtn=document.getElementById('condAllSame');
    if(allBtn){allBtn.setAttribute('aria-pressed',allSame?'true':'false');allBtn.style.background=allSame?'#EAF3EC':'';allBtn.style.borderColor=allSame?'#4A7C59':'';}
    document.querySelectorAll('.cond-diff-btn').forEach(function(b){
      var on=state[b.dataset.cond]==='diff';
      b.setAttribute('aria-pressed', on?'true':'false');
      b.style.background=on?'#FDF0E4':''; b.style.borderColor=on?'#D9A05B':'';
    });
    var dr=document.getElementById('condDetailRow');
    if(dr){
      if(activeCond && state[activeCond]==='diff'){
        dr.classList.remove('hidden');
        dr.innerHTML='<p class="text-xs font-bold text-ink">'+labels[activeCond].replace(/이$|가$/,'')+' 어떻게 달랐나요? <span class="font-medium text-muted">(선택)</span></p><div class="mt-2 flex flex-wrap gap-2">'+detailOptions[activeCond].map(function(v){var on=state[activeCond+'Detail']===v;return '<button type="button" class="cond-detail-btn rounded-full border px-3 py-2 text-xs font-bold" data-detail="'+v+'" aria-pressed="'+on+'" style="background:'+(on?'#FDF0E4':'#fff')+';border-color:'+(on?'#D9A05B':'#E9DCCE')+'">'+v+'</button>';}).join('')+'</div>';
        dr.querySelectorAll('.cond-detail-btn').forEach(function(b){b.addEventListener('click',function(){if(state[activeCond+'Detail']===b.dataset.detail)delete state[activeCond+'Detail'];else state[activeCond+'Detail']=b.dataset.detail;save();render();});});
      } else { dr.classList.add('hidden'); dr.innerHTML=''; }
    }
    var wm=document.getElementById('walkMinRow');
    if(wm){wm.classList.toggle('hidden',!state.walk);wm.classList.toggle('flex',!!state.walk);}
    document.querySelectorAll('.walkmin-btn').forEach(function(b){
      var on=String(state.walkMin||'')===b.dataset.min;
      b.style.background=on?'#EAF3EC':'';b.style.borderColor=on?'#4A7C59':'';b.setAttribute('aria-pressed',on?'true':'false');
      b.setAttribute('aria-label','산책 시간 '+(b.dataset.min==='30'?'30분 이상':b.dataset.min+'분')+(on?', 선택됨':''));
      b.textContent=(on?'✓ ':'')+(b.dataset.min==='30'?'30분+':b.dataset.min+'분');
    });
    var wms=document.getElementById('walkMinStatus');
    if(wms) wms.textContent=state.walk?(state.walkMin?('산책 시간 '+(String(state.walkMin)==='30'?'30분 이상':state.walkMin+'분')+' 선택됨'):'산책 시간을 골라 주세요'):'';
    var memo=document.getElementById('routineMemo');
    if(memo && document.activeElement!==memo) memo.value=state.memo||'';
    var n=['walk','meal','water'].filter(function(k){return state[k]}).length;
    var m=document.getElementById('routineMsg');
    if(m) m.textContent=n?(dateLabel(editingDate)+' '+n+'가지 챙겼어요. 수고하셨어요.'):'';
    // 최근 7일 요약
    var days=[]; for(var i=6;i>=0;i--){var d=new Date(today); d.setDate(today.getDate()-i); days.push(load(d));}
    var recorded=days.filter(function(s){return hasRecord(s)}).length;
    var counts={walk:0,meal:0,water:0};
    days.forEach(function(s){Object.keys(counts).forEach(function(k){if(s[k])counts[k]++})});
    var notices=[];
    Object.keys(labels).forEach(function(k){
      var diffDays=days.filter(function(s){return s[k]==='diff'}).length;
      var streak=0; for(var j=days.length-1;j>=0;j--){if(days[j][k]==='diff')streak++;else break;}
      if(streak>=2) notices.push(labels[k]+' 평소와 다른 날이 '+streak+'일 이어지고 있어요.');
      else if(diffDays>=3) notices.push('최근 7일 중 '+diffDays+'일, '+labels[k]+' 평소와 달랐어요.');
    });
    var todayDiff=Object.keys(labels).filter(function(k){return state[k]==='diff'});
    if(todayDiff.length>=2 && !notices.length) notices.push('오늘은 '+todayDiff.map(function(k){return labels[k].replace(/이$|가$/,'')+detailText(state,k)}).join('·')+' 상태가 평소와 달라요.');
    if(hasConcern(state)) notices.push('우려되는 모습이 기록됐어요.');
    var ha=document.getElementById('routineHealthAlert');
    if(ha){
      if(todayDiff.length>=2 || hasConcern(state)){
        ha.textContent='⚠️ '+dateLabel(editingDate)+' '+todayDiff.map(function(k){return labels[k].replace(/이$|가$/,'')+detailText(state,k)}).join('·')+' 상태가 평소와 달라요. '+CONSULT_URGENT;
        ha.classList.remove('hidden');
      } else if(todayDiff.length===1){
        ha.textContent=dateLabel(editingDate)+' '+labels[todayDiff[0]]+' 평소와 달라요'+detailText(state,todayDiff[0])+'. 기록이 없는 항목은 평소 같다는 뜻이 아니에요. '+CONSULT_WATCH;
        ha.classList.remove('hidden');
      } else { ha.textContent=''; ha.classList.add('hidden'); }
    }
    var w=document.getElementById('routineWeek');
    if(w){
      var dots=days.map(function(s){var diff=Object.keys(labels).some(function(k){return s[k]==='diff'});return diff?'🟠':(hasRecord(s)?'🟢':'⚪')}).join(' ');
      var html='<b class="text-ink">최근 7일</b> · 기록한 날 '+recorded+'일<br><span aria-label="최근 7일 상태">'+dots+'</span> <span class="text-xs">🟢 기록 · 🟠 평소와 다름 · ⚪ 기록 없음</span><br>🦮 산책 '+counts.walk+'일 · 🍚 밥 '+counts.meal+'일 · 💧 물 '+counts.water+'일';
      if(notices.length) html+='<br><span class="font-semibold text-[#9A6B2F]">🌿 '+notices.join(' ')+' '+(hasConcern(state)?CONSULT_URGENT:CONSULT_WATCH)+'</span>';
      else if(recorded>=3) html+='<br>기록된 날 중 평소와 다름으로 표시된 날은 없어요. 기록 없는 날(⚪)은 평소 같다는 뜻이 아니에요.';
      else html+='<br>며칠 기록하면 변화를 알아차리기 쉬워요.';
      w.innerHTML=html;
      var noticeKey=notices.join('|');
      if(notices.length && noticeKey!==lastNoticeKey){var wd=document.getElementById('routineWeekDetails'); if(wd) wd.open=true;}
      lastNoticeKey=noticeKey;
    }
    // 이번 달 점 요약 (기존 7일 점 확장, 이 기기 기록만)
    var monthEl=document.getElementById('routineMonth');
    if(monthEl){
      var year=viewYear, month=viewMonth; var isCurrentMonth=(year===today.getFullYear()&&month===today.getMonth());
      var firstDay=new Date(year,month,1), lastDate=new Date(year,month+1,0).getDate();
      var mCounts={walk:0,meal:0,water:0}, mRecorded=0, mDiff=0, cells='';
      for(var blank=0;blank<firstDay.getDay();blank++) cells+='<span aria-hidden="true"></span>';
      for(var date=1;date<=lastDate;date++){
        var d2=new Date(year,month,date), s2=(!isCurrentMonth||date<=today.getDate())?load(d2):{};
        var has=hasRecord(s2);
        var diff=Object.keys(labels).some(function(k){return s2[k]==='diff'});
        if(has)mRecorded++; if(diff)mDiff++;
        Object.keys(mCounts).forEach(function(k){if(s2[k])mCounts[k]++});
        var dot=diff?'🟠':(has?'🟢':'⚪'); // 미래 날짜도 기록 없음과 같은 ⚪ 점으로 표기
        var isFuture=isCurrentMonth&&date>today.getDate();
        var status=isFuture?'아직 오지 않은 날':(diff?'평소와 다름 기록':(has?'기록 있음':'기록 없음'));
        var ring=(isCurrentMonth&&date===today.getDate())?' outline:2px solid #4A7C59; outline-offset:1px; border-radius:9999px;':'';
        cells+='<button type="button" class="cal-day-btn" data-date="'+date+'" '+(isFuture?'disabled ':'')+'aria-label="'+(month+1)+'월 '+date+'일 '+status+(isFuture?'':', 눌러서 상세 보기')+'" title="'+(month+1)+'월 '+date+'일 · '+status+'" style="display:flex;flex-direction:column;align-items:center;gap:0;line-height:1.15;min-height:44px;justify-content:center;background:none;border:none;cursor:'+(isFuture?'default':'pointer')+';'+ring+'"><span aria-hidden="true"'+(isFuture?' style="opacity:.45"':'')+'>'+dot+'</span><span aria-hidden="true" style="font-size:12px">'+date+'</span></button>';
      }
      monthEl.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><button type="button" class="month-nav-btn rounded-full border border-[#E9DCCE] bg-white px-3 py-1 font-bold" data-dir="-1" aria-label="이전 달 기록 보기">← 이전 달</button><b class="text-ink">'+year+'년 '+(month+1)+'월 기록</b> · 기록한 날 '+mRecorded+'일<button type="button" class="month-nav-btn rounded-full border border-[#E9DCCE] bg-white px-3 py-1 font-bold" data-dir="1" aria-label="다음 달 기록 보기"'+(isCurrentMonth?' disabled style="opacity:.4"':'')+'>다음 달 →</button></div>'
        +'<div aria-hidden="true" style="display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:12px;margin-top:6px"><span>일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div>'
        +'<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px 2px;text-align:center;margin-top:2px">'+cells+'</div>'
        +'<div class="mt-2"><span class="text-xs">🟢 기록 · 🟠 평소와 다름 · ⚪ 기록 없음(흐린 ⚪는 아직 오지 않은 날)</span><br>🦮 산책 '+mCounts.walk+'일 · 🍚 밥 '+mCounts.meal+'일 · 💧 물 '+mCounts.water+'일'+(mDiff?' · 평소와 달랐던 날 '+mDiff+'일':'')+'</div>'
        +'<p class="mt-1 text-xs leading-4">점수는 없어요. 날짜를 누르면 그날 기록을 보고 수정·삭제할 수 있어요. 이 기기 기록이며 진단이 아니에요.</p>';
      monthEl.querySelectorAll('.cal-day-btn').forEach(function(b){b.addEventListener('click',function(){showDayDetail(new Date(year,month,Number(b.dataset.date)));});});
      monthEl.querySelectorAll('.month-nav-btn').forEach(function(b){b.addEventListener('click',function(){
        var next=new Date(viewYear,viewMonth+Number(b.dataset.dir),1);
        if(next>new Date(today.getFullYear(),today.getMonth(),1))return;
        viewYear=next.getFullYear(); viewMonth=next.getMonth(); render();
      });});
    }
  }
  document.querySelectorAll('.routine-btn').forEach(function(b){
    b.addEventListener('click',function(){var k=b.dataset.routine;if(state[k]){delete state[k];if(k==='walk')delete state.walkMin;}else state[k]=true;save();render();});
  });
  var allBtn=document.getElementById('condAllSame');
  if(allBtn) allBtn.addEventListener('click',function(){
    var allSame=condKeys.every(function(k){return state[k]==='same'}) && state.vomit!=='diff';
    if(allSame){condKeys.forEach(function(k){delete state[k];delete state[k+'Detail'];});activeCond=null;}
    else{condKeys.forEach(function(k){state[k]='same';delete state[k+'Detail'];});delete state.vomit;delete state.vomitDetail;activeCond=null;}
    save();render();
  });
  document.querySelectorAll('.cond-diff-btn').forEach(function(b){
    b.addEventListener('click',function(){
      if(state[b.dataset.cond]==='diff'){delete state[b.dataset.cond];delete state[b.dataset.cond+'Detail'];if(activeCond===b.dataset.cond)activeCond=null;}
      else{state[b.dataset.cond]='diff';activeCond=b.dataset.cond;}
      save();render();
    });
  });
  document.querySelectorAll('.walkmin-btn').forEach(function(b){
    b.addEventListener('click',function(){
      if(String(state.walkMin||'')===b.dataset.min) delete state.walkMin; else state.walkMin=Number(b.dataset.min);
      save();render();
    });
  });
  var memo=document.getElementById('routineMemo');
  if(memo) memo.addEventListener('input',function(){state.memo=memo.value.trim();if(!state.memo)delete state.memo;save();render();});
  function fmtDay(d,s){
    var parts=[];
    if(s.walk)parts.push('산책'+(s.walkMin?' '+s.walkMin+'분':''));
    if(s.meal)parts.push('밥 먹음'); if(s.water)parts.push('물 갈아줌');
    Object.keys(labels).forEach(function(k){if(s[k]==='diff')parts.push(labels[k].replace(/이$|가$/,'')+' 평소와 다름'+detailText(s,k));else if(s[k]==='same')parts.push(labels[k].replace(/이$|가$/,'')+' 평소 같음');});
    if(s.memo)parts.push('메모: '+s.memo);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+' · '+(parts.length?parts.join(', '):'기록 없음');
  }
  function showDayDetail(d){
    selectedDate=new Date(d); deleteArmed=false;
    var wrap=document.getElementById('routineDayDetailWrap');
    var el=document.getElementById('routineDayDetail');
    var delBtn=document.getElementById('routineDayDeleteBtn');
    if(delBtn)delBtn.textContent='이 날짜 기록 삭제';
    if(el)el.textContent=fmtDay(d,load(d))+(hasRecord(load(d))?'':' · 수정 버튼을 누르면 이 날짜에 기록할 수 있어요.');
    if(wrap)wrap.classList.remove('hidden');
  }
  function switchEditingDate(d){
    editingDate=new Date(d); key=dayKey(editingDate); state=load(editingDate); activeCond=null; render();
  }
  var backTodayBtn=document.getElementById('routineBackTodayBtn');
  if(backTodayBtn)backTodayBtn.addEventListener('click',function(){switchEditingDate(today);});
  var dayEditBtn=document.getElementById('routineDayEditBtn');
  if(dayEditBtn)dayEditBtn.addEventListener('click',function(){
    if(!selectedDate)return;
    switchEditingDate(selectedDate);
    var titleEl=document.getElementById('routineTitle');
    if(titleEl&&titleEl.scrollIntoView)titleEl.scrollIntoView({behavior:'smooth',block:'center'});
  });
  var dayDeleteBtn=document.getElementById('routineDayDeleteBtn');
  if(dayDeleteBtn)dayDeleteBtn.addEventListener('click',function(){
    if(!selectedDate)return;
    var k=dayKey(selectedDate);
    if(!hasRecord(load(selectedDate))){showDayDetail(selectedDate);var el0=document.getElementById('routineDayDetail');if(el0)el0.textContent=fmtDay(selectedDate,{})+' · 삭제할 기록이 없어요.';return;}
    if(!deleteArmed){
      deleteArmed=true; dayDeleteBtn.textContent='정말 삭제 (되돌릴 수 없어요)';
      var el1=document.getElementById('routineDayDetail');
      if(el1)el1.textContent=dateLabel(selectedDate)+' 기록만 삭제해요. 다른 날짜는 그대로예요. 한 번 더 누르면 삭제돼요.';
      return;
    }
    try{localStorage.removeItem(k);}catch(e){}
    deleteArmed=false; dayDeleteBtn.textContent='이 날짜 기록 삭제';
    if(dayKey(editingDate)===k){state={};activeCond=null;}
    render(); showDayDetail(selectedDate);
    var el2=document.getElementById('routineDayDetail');
    if(el2)el2.textContent=dateLabel(selectedDate)+' 기록을 삭제했어요. 다른 날짜 기록은 그대로예요.';
  });
  var dayCloseBtn=document.getElementById('routineDayCloseBtn');
  if(dayCloseBtn)dayCloseBtn.addEventListener('click',function(){
    var wrap=document.getElementById('routineDayDetailWrap'); if(wrap)wrap.classList.add('hidden');
    selectedDate=null; deleteArmed=false;
  });
  function setMsg(t){var m=document.getElementById('routineBackupMsg');if(m){m.textContent=t;m.classList.remove('hidden');}var d=document.getElementById('routineBackupDetails');if(d)d.open=true;}
  var vetBtn=document.getElementById('vetSummaryBtn');
  if(vetBtn)vetBtn.addEventListener('click',function(){
    var lines=['[구르미의 하루] 최근 7일 루틴 요약','기록은 보호자 관찰 메모이며 진단이 아닙니다.'];
    for(var i=6;i>=0;i--){var d=new Date(today);d.setDate(today.getDate()-i);lines.push(fmtDay(d,load(d)));}
    var text=lines.join('\n');
    function done(){setMsg('병원 요약을 복사했어요. 메모장이나 병원 접수에 붙여넣어 보여주세요.');}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done).catch(function(){fallback();});}else fallback();
    function fallback(){var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');done();}catch(e){setMsg('복사가 안 됐어요. 최근 7일 기록을 열어 직접 보여주세요.');}ta.remove();}
  });
  var expBtn=document.getElementById('routineExportBtn');
  if(expBtn)expBtn.addEventListener('click',function(){
    var data={app:'gurumi-routine-backup',version:1,exportedAt:new Date().toISOString(),records:{}};
    for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^pogeun-routine-\d{4}-\d{2}-\d{2}$/.test(k)){try{data.records[k]=JSON.parse(localStorage.getItem(k));}catch(e){}}}
    var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='gurumi-routine-backup.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
    setMsg('기록 '+Object.keys(data.records).length+'일치를 내보냈어요.');
  });
  function cleanImportRecord(v){
    if(!v||typeof v!=='object'||Array.isArray(v))return null;
    var clean={};
    ['walk','meal','water'].forEach(function(x){if(v[x]===true)clean[x]=true;});
    if([10,20,30].indexOf(v.walkMin)>=0&&clean.walk)clean.walkMin=v.walkMin;
    Object.keys(labels).forEach(function(x){if(v[x]==='same'||v[x]==='diff')clean[x]=v[x];if(clean[x]==='diff'&&detailOptions[x].indexOf(v[x+'Detail'])>=0)clean[x+'Detail']=v[x+'Detail'];});
    if(typeof v.memo==='string'&&v.memo.trim())clean.memo=v.memo.trim().slice(0,80);
    return hasRecord(clean)?clean:null;
  }
  function validDateKey(k){
    var m=/^pogeun-routine-(\d{4})-(\d{2})-(\d{2})$/.exec(k); if(!m)return false;
    var d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));
    return d.getFullYear()===Number(m[1])&&d.getMonth()===Number(m[2])-1&&d.getDate()===Number(m[3]);
  }
  function hideImportPreview(){
    pendingImport=null;
    var prev=document.getElementById('routineImportPreview');
    if(prev)prev.classList.add('hidden');
  }
  var impBtn=document.getElementById('routineImportBtn'), impFile=document.getElementById('routineImportFile');
  if(impBtn&&impFile){
    impBtn.addEventListener('click',function(){impFile.click();});
    impFile.addEventListener('change',function(){
      var f=impFile.files&&impFile.files[0]; impFile.value=''; if(!f)return;
      hideImportPreview();
      if(f.size>1024*1024){setMsg('파일이 너무 커요. 백업 파일인지 확인해 주세요. 기존 기록은 그대로예요.');return;}
      f.text().then(function(text){
        var data=JSON.parse(text), rec=data&&data.records;
        if(!rec||typeof rec!=='object'||Array.isArray(rec))throw new Error('bad');
        var cleaned={}, skipped=0;
        Object.keys(rec).forEach(function(k){
          if(!validDateKey(k)){skipped++;return;}
          var clean=cleanImportRecord(rec[k]);
          if(clean)cleaned[k]=clean; else skipped++;
        });
        var fileKeys=Object.keys(cleaned);
        if(!fileKeys.length)throw new Error('empty');
        var existingKeys=existingRecordKeys();
        var overwriteKeys=fileKeys.filter(function(k){return existingKeys.indexOf(k)>=0;});
        var newKeys=fileKeys.filter(function(k){return existingKeys.indexOf(k)<0;});
        var keepCount=existingKeys.filter(function(k){return fileKeys.indexOf(k)<0;}).length;
        pendingImport=cleaned;
        var prev=document.getElementById('routineImportPreview');
        var prevText=document.getElementById('routineImportPreviewText');
        if(prevText)prevText.textContent='불러오기 전에 확인해 주세요. 지금 이 기기 기록 '+existingKeys.length+'일치, 파일 기록 '+fileKeys.length+'일치예요. 같은 날짜 '+overwriteKeys.length+'일치는 파일 내용으로 바뀌고, 새 날짜 '+newKeys.length+'일치가 추가돼요. 파일에 없는 기존 '+keepCount+'일치는 그대로 둡니다.'+(skipped?' 형식이 맞지 않는 '+skipped+'건은 건너뜁니다.':'')+' 되돌리려면 취소하고 먼저 기록 내보내기로 지금 기록을 저장해 주세요.';
        if(prev)prev.classList.remove('hidden');
        var details=document.getElementById('routineBackupDetails'); if(details)details.open=true;
      }).catch(function(){hideImportPreview();setMsg('불러오지 못했어요. 구르미 기록 백업 파일인지 확인해 주세요. 기존 기록은 그대로예요.');});
    });
  }
  var impConfirmBtn=document.getElementById('routineImportConfirmBtn');
  if(impConfirmBtn)impConfirmBtn.addEventListener('click',function(){
    if(!pendingImport)return;
    var cleaned=pendingImport;
    // 실패하면 기존 기록으로 되돌리기 위해 덮어쓸 날짜의 원래 값을 보관합니다.
    var backup={};
    Object.keys(cleaned).forEach(function(k){backup[k]=localStorage.getItem(k);});
    try{
      Object.keys(cleaned).forEach(function(k){localStorage.setItem(k,JSON.stringify(cleaned[k]));});
    }catch(e){
      Object.keys(backup).forEach(function(k){
        try{ if(backup[k]===null)localStorage.removeItem(k); else localStorage.setItem(k,backup[k]); }catch(e2){}
      });
      hideImportPreview();
      setMsg('불러오기에 실패해 기존 기록을 그대로 유지했어요.');
      return;
    }
    var n=Object.keys(cleaned).length;
    hideImportPreview();
    state=load(editingDate); activeCond=null; render();
    if(selectedDate)showDayDetail(selectedDate);
    setMsg('기록 '+n+'일치를 불러왔어요. 같은 날짜만 파일 내용으로 바뀌었고, 파일에 없는 날짜는 그대로예요.');
  });
  var clearMode=null;
  function hideClearPreview(){clearMode=null;var p=document.getElementById('routineClearPreview');if(p)p.classList.add('hidden');}
  function armClear(mode){
    var todayKey=dayKey(today);
    var allKeys=existingRecordKeys();
    if(mode==='today'&&!hasRecord(load(today))){hideClearPreview();setMsg('지울 오늘 기록이 없어요.');return;}
    if(mode==='all'&&!allKeys.length){hideClearPreview();setMsg('지울 기록이 없어요.');return;}
    clearMode=mode;
    var t=document.getElementById('routineClearPreviewText');
    if(t)t.textContent=(mode==='today'
      ? '오늘 기록만 지워요. 다른 날짜 기록은 그대로예요.'
      : '이 기기의 루틴 기록 '+allKeys.length+'일치를 모두 지워요.')
      +' 지운 기록은 되돌릴 수 없어요. 남기고 싶으면 취소하고 먼저 기록 내보내기로 저장해 주세요.';
    var p=document.getElementById('routineClearPreview');if(p)p.classList.remove('hidden');
    var d=document.getElementById('routineBackupDetails');if(d)d.open=true;
  }
  var clearTodayBtn=document.getElementById('routineClearTodayBtn');
  if(clearTodayBtn)clearTodayBtn.addEventListener('click',function(){armClear('today');});
  var clearAllBtn=document.getElementById('routineClearAllBtn');
  if(clearAllBtn)clearAllBtn.addEventListener('click',function(){armClear('all');});
  var clearCancelBtn=document.getElementById('routineClearCancelBtn');
  if(clearCancelBtn)clearCancelBtn.addEventListener('click',function(){hideClearPreview();setMsg('지우기를 취소했어요. 기록은 그대로예요.');});
  var clearConfirmBtn=document.getElementById('routineClearConfirmBtn');
  if(clearConfirmBtn)clearConfirmBtn.addEventListener('click',function(){
    if(!clearMode)return;
    var mode=clearMode;
    try{
      if(mode==='today'){localStorage.removeItem(dayKey(today));}
      else{existingRecordKeys().forEach(function(k){localStorage.removeItem(k);});}
    }catch(e){hideClearPreview();setMsg('지우지 못했어요. 기록은 그대로예요.');return;}
    hideClearPreview();
    if(mode==='all'||isToday(editingDate)){state=load(editingDate);activeCond=null;}
    render();
    if(selectedDate)showDayDetail(selectedDate);
    setMsg(mode==='today'?'오늘 기록을 지웠어요. 다른 날짜 기록은 그대로예요.':'전체 기록을 초기화했어요.');
  });
  var impCancelBtn=document.getElementById('routineImportCancelBtn');
  if(impCancelBtn)impCancelBtn.addEventListener('click',function(){
    hideImportPreview();
    setMsg('불러오기를 취소했어요. 기존 기록은 그대로예요.');
  });

  render();
})();
