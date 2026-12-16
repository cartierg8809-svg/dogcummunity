
    (function () {
      const BOOKMARK_KEY = 'pogeun_bookmarks';
      let bookmarks = [];
      try { bookmarks = JSON.parse(localStorage.getItem(BOOKMARK_KEY)) || []; } catch (e) {}

      async function api(path, body) {
        const r = await fetch(path, body === undefined ? { credentials: 'same-origin', cache: 'no-store' } : { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || '요청에 실패했습니다. (' + r.status + ')');
        return d;
      }

      const formatDate = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString('ko-KR');

      let posts = [];
      let currentUser = '';
      let activeCategory = '전체';
      let searchQuery = '';
      let sortBy = 'latest';
      let savedOnly = false;
      let currentDetailId = null;

      async function loadPosts() {
        try {
          const d = await api('/api/posts');
          posts = d.posts.map((p) => ({ id: p.id, category: p.category, title: p.title, content: p.body, author: p.display_name, date: formatDate(p.created_at), likes: p.reaction_count, commentCount: p.comment_count, bookmarked: bookmarks.includes(p.id) }));
          renderPosts();
        } catch (e) { showToast(e.message); }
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
        const postAuthor = document.getElementById('postAuthor');
        if (currentUser) {
          authBtn.textContent = currentUser + '님';
          if (postAuthor && !postAuthor.value) postAuthor.value = currentUser;
        } else {
          authBtn.textContent = '로그인';
        }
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
          const q = searchQuery.trim().toLowerCase();
          list = list.filter((p) => {
            const haystack = [p.title, p.content, p.author, p.category, ...[]].join(' ').toLowerCase();
            return haystack.includes(q);
          });
        }
        if (sortBy === 'popular') {
          list.sort((a, b) => b.likes - a.likes);
        } else if (sortBy === 'comments') {
          list.sort((a, b) => b.commentCount - a.commentCount);
        }
        return list;
      }

      function createInFeedAdCard() {
        const div = document.createElement('div');
        div.className = 'ad-slot-box relative flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#B7C7BE] bg-white/60 p-6 text-center';
        div.innerHTML = `
          <span class="absolute left-4 top-4 rounded bg-[#E7ECE9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">AD · 네이티브 광고</span>
          <div class="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sage text-xl">🛍️</div>
          <h3 class="text-sm font-bold text-ink">피드 맞춤 광고 영역</h3>
          <p class="mt-1.5 max-w-[240px] text-xs leading-relaxed text-muted">게시글 카드와 자연스럽게 어우러지는 Google AdSense 인피드 광고 또는 펫 커머스 제휴 카드 슬롯입니다.</p>
        `;
        return div;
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
          emptyState.classList.remove('hidden');
          emptyState.classList.add('flex');
          return;
        }
        emptyState.classList.add('hidden');
        emptyState.classList.remove('flex');

        filtered.forEach((post, idx) => {
          const card = document.createElement('article');
          card.className = 'group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-sage-border bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-forest/50 hover:shadow-md';
          card.dataset.id = post.id;

          const tagsHtml = [].slice(0, 3).map((t) => `<span class="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-medium text-muted">#${escapeHtml(t)}</span>`).join('');
          const imageHtml = post.image
            ? `<div class="h-48 w-full overflow-hidden bg-sage"><img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" class="h-full w-full object-cover transition duration-300 group-hover:scale-105" /></div>`
            : '';

          card.innerHTML = `
            ${imageHtml}
            <div class="flex flex-1 flex-col p-5">
              <div class="flex items-center justify-between gap-2">
                <span class="rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-semibold text-forest">${escapeHtml(post.category)}</span>
                <span class="text-[11px] text-muted">${escapeHtml(post.date)}</span>
              </div>
              <h3 class="mt-2.5 line-clamp-2 text-base font-bold leading-snug text-ink group-hover:text-forest">${escapeHtml(post.title)}</h3>
              <p class="mt-2 line-clamp-3 flex-1 text-xs leading-relaxed text-muted">${escapeHtml(post.content)}</p>
              <div class="mt-3 flex flex-wrap gap-1.5">${tagsHtml}</div>
              <div class="mt-4 flex items-center justify-between border-t border-[#F0EFE8] pt-3 text-xs text-muted">
                <span class="font-semibold text-ink">${escapeHtml(post.author)}</span>
                <div class="flex items-center gap-3">
                  <button type="button" data-action="like" data-id="${post.id}" class="inline-flex items-center gap-1 transition hover:text-forest ${post.liked ? 'font-bold text-rose-500' : ''}">
                    <span>${post.liked ? '❤️' : '🤍'}</span>
                    <span>${post.likes}</span>
                  </button>
                  <span class="inline-flex items-center gap-1">
                    <span>💬</span>
                    <span>${post.commentCount}</span>
                  </span>
                  <button type="button" data-action="bookmark" data-id="${post.id}" aria-label="저장" class="transition hover:text-forest ${post.bookmarked ? 'text-forest' : ''}">
                    ${post.bookmarked ? '🔖' : '📑'}
                  </button>
                </div>
              </div>
            </div>
          `;
          grid.appendChild(card);

          // 3번째 카드 뒤에 인피드 광고 슬롯 1개 삽입
          if (idx === 2) {
            grid.appendChild(createInFeedAdCard());
          }
        });

        // 게시글이 3개 미만일 때도 피드 끝에 광고 슬롯 표시
        if (filtered.length > 0 && filtered.length < 3) {
          grid.appendChild(createInFeedAdCard());
        }
      }

      function updateCategoryTabsUI() {
        document.querySelectorAll('.cat-tab').forEach((btn) => {
          const active = btn.dataset.cat === activeCategory;
          btn.className = active
            ? 'cat-tab rounded-full bg-forest px-4 py-1.5 text-xs font-semibold text-white transition sm:text-sm'
            : 'cat-tab rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-muted transition hover:text-forest sm:text-sm';
        });
      }

      function openWriteModal() {
        if (!currentUser) return openLogin();
        const modal = document.getElementById('writeModal');
        if (currentUser) document.getElementById('postAuthor').value = currentUser;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }

      function closeWriteModal() {
        const modal = document.getElementById('writeModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }

      async function openDetailModal(id) {
        const post = posts.find((p) => p.id === id);
        if (!post) return;
        currentDetailId = id;

        document.getElementById('detailImageWrap').classList.add('hidden');
        document.getElementById('detailCategory').textContent = post.category;
        document.getElementById('detailTitle').textContent = post.title;
        document.getElementById('detailAuthor').textContent = post.author;
        document.getElementById('detailDate').textContent = post.date;
        document.getElementById('detailContent').textContent = post.content;

        const tagsWrap = document.getElementById('detailTags');
        tagsWrap.innerHTML = [].map((t) => `<span class="rounded-full bg-cream px-3 py-1 text-xs font-medium text-muted">#${escapeHtml(t)}</span>`).join('');

        document.getElementById('detailLikeCount').textContent = post.likes;
        document.getElementById('detailBookmarkText').textContent = post.bookmarked ? '저장됨' : '저장하기';

        const commentsList = document.getElementById('detailCommentsList');
        let comments = [];
        try { comments = (await api('/api/posts/' + id + '/comments')).comments; } catch (e) { showToast(e.message); }
        if (currentDetailId !== id) return;
        document.getElementById('detailCommentCount').textContent = comments.length;
        commentsList.innerHTML = comments.length
          ? comments.map((c) => `<li class="rounded-2xl bg-cream px-4 py-2.5 text-xs sm:text-sm"><span class="font-bold text-ink">${escapeHtml(c.display_name)}</span> <span class="ml-1.5 text-ink/90">${escapeHtml(c.body)}</span></li>`).join('')
          : '<li class="text-xs text-muted">아직 댓글이 없어요. 첫 댓글을 남겨보세요!</li>';

        const modal = document.getElementById('detailModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }

      function closeDetailModal() {
        const modal = document.getElementById('detailModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        currentDetailId = null;
      }

      async function toggleLike(id) {
        if (!currentUser) return openLogin();
        try {
          const d = await api('/api/posts/' + id + '/reaction', {});
          const post = posts.find((p) => p.id === id);
          post.likes = d.count;
          post.liked = d.liked;
          renderPosts();
          if (currentDetailId === id) document.getElementById('detailLikeCount').textContent = d.count;
        } catch (e) { showToast(e.message); }
      }

      let authMode = 'login';

      function setAuthMode(mode) {
        authMode = mode === 'register' ? 'register' : 'login';
        const registering = authMode === 'register';
        showAuthMessage('');
        document.getElementById('authModalTitle').textContent = registering ? '새 계정 만들기' : '로그인';
        document.getElementById('authModalDescription').textContent = registering
          ? '이메일, 비밀번호, 닉네임을 입력하면 바로 가입할 수 있어요.'
          : '가입한 이메일과 비밀번호를 입력해 주세요.';
        document.getElementById('nicknameInputWrap').classList.toggle('hidden', !registering);
        document.getElementById('loginNickname').classList.toggle('hidden', !registering);
        document.getElementById('loginNickname').required = registering;
        document.getElementById('signupProfileFields').classList.toggle('hidden', !registering);
        document.getElementById('authSubmitBtn').textContent = registering ? '회원가입 완료' : '로그인';
        document.getElementById('loginPassword').autocomplete = registering ? 'new-password' : 'current-password';
        document.getElementById('registerBtn').textContent = registering ? '이미 계정이 있나요? 로그인' : '처음이신가요? 회원가입';
      }

      function openLogin(mode = 'login') {
        setAuthMode(mode);
        const modal = document.getElementById('loginModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        document.getElementById('loginEmail').focus();
      }

      function showAuthMessage(message, isError = true) {
        const el = document.getElementById('authMessage');
        el.textContent = message;
        el.classList.toggle('hidden', !message);
        el.classList.toggle('text-red-700', isError);
        el.classList.toggle('text-forest', !isError);
      }

      async function auth(action) {
        const value = (id) => document.getElementById(id).value.trim();
        const submit = document.getElementById('authSubmitBtn');
        const originalText = action === 'register' ? '회원가입 완료' : '로그인';
        if (submit.disabled) return;
        submit.disabled = true;
        submit.textContent = '처리 중...';
        showAuthMessage('');
        try {
          const payload = { email: value('loginEmail'), password: document.getElementById('loginPassword').value };
          if (action === 'register') {
            payload.displayName = value('loginNickname');
            payload.demographicsConsent = document.getElementById('profileConsent').checked;
            payload.ageGroup = value('profileAge');
            payload.gender = value('profileGender');
            payload.occupation = value('profileOccupation');
            payload.region = value('profileRegion');
            payload.petName = value('petName');
            payload.petSpecies = document.getElementById('petSpecies').value;
            payload.petBreed = value('petBreed');
            payload.petAgeGroup = document.getElementById('petAge').value;
          }
          const d = await api('/api/auth/' + action, payload);
          if (!d.user || !d.user.display_name) throw new Error('서버 응답을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          currentUser = d.user.display_name;
          updateAuthUI();
          document.getElementById('loginForm').reset();
          setAuthMode('login');
          showAuthMessage('');
          const modal = document.getElementById('loginModal');
          modal.classList.add('hidden');
          modal.classList.remove('flex');
          showToast(currentUser + '님, 환영해요! 🐾');
        } catch (e) {
          showAuthMessage(e.message || '회원가입 요청을 처리하지 못했습니다.');
        } finally {
          submit.disabled = false;
          submit.textContent = authMode === 'register' ? '회원가입 완료' : '로그인';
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
      api('/api/auth/me').then((d) => { currentUser = d.user ? d.user.display_name : ''; updateAuthUI(); }).catch(() => {});
      loadPosts();

      document.getElementById('mobileMenuBtn').addEventListener('click', () => {
        document.getElementById('mobileMenu').classList.toggle('hidden');
      });
      document.querySelectorAll('.mobile-nav-link').forEach((link) => {
        link.addEventListener('click', () => {
          document.getElementById('mobileMenu').classList.add('hidden');
        });
      });

      ['headerWriteBtn', 'mobileWriteBtn', 'heroWriteBtn', 'communityWriteBtn', 'emptyWriteBtn', 'bannerJoinBtn', 'fabWriteBtn'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', () => {
          document.getElementById('mobileMenu').classList.add('hidden');
          openWriteModal();
        });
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
        if (e.target.id === 'loginModal') {
          e.target.classList.add('hidden');
          e.target.classList.remove('flex');
        }
      });

      document.getElementById('authBtn').addEventListener('click', async () => {
        if (!currentUser) return openLogin();
        try {
          await api('/api/auth/logout', {});
          currentUser = '';
          updateAuthUI();
          showToast('로그아웃 되었어요.');
        } catch (e) { showToast(e.message); }
      });
      document.getElementById('closeLoginModal').addEventListener('click', () => {
        const modal = document.getElementById('loginModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      });
      document.getElementById('loginForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (!form.reportValidity()) return;
        auth(authMode);
      });
      document.getElementById('registerBtn').addEventListener('click', () => {
        setAuthMode(authMode === 'login' ? 'register' : 'login');
      });

      document.getElementById('searchForm').addEventListener('submit', (e) => {
        e.preventDefault();
        searchQuery = document.getElementById('searchInput').value;
        renderPosts();
        document.getElementById('community').scrollIntoView({ behavior: 'smooth' });
      });

      document.getElementById('searchInput').addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderPosts();
      });

      document.getElementById('clearSearchBtn').addEventListener('click', () => {
        searchQuery = '';
        document.getElementById('searchInput').value = '';
        renderPosts();
      });

      document.querySelectorAll('.quick-tag').forEach((btn) => {
        btn.addEventListener('click', () => {
          searchQuery = btn.dataset.keyword;
          document.getElementById('searchInput').value = searchQuery;
          renderPosts();
          document.getElementById('community').scrollIntoView({ behavior: 'smooth' });
        });
      });

      document.querySelectorAll('.topic-card').forEach((card) => {
        card.addEventListener('click', () => {
          activeCategory = card.dataset.category;
          updateCategoryTabsUI();
          renderPosts();
          document.getElementById('community').scrollIntoView({ behavior: 'smooth' });
        });
      });

      document.getElementById('viewAllTopicsBtn').addEventListener('click', () => {
        activeCategory = '전체';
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

      document.getElementById('commentForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = currentDetailId;
        const input = document.getElementById('commentInput');
        const text = input.value.trim();
        if (!id || !text) return;
        if (!currentUser) return openLogin();
        try {
          await api('/api/posts/' + id + '/comments', { body: text });
          input.value = '';
          await loadPosts();
          await openDetailModal(id);
          showToast('댓글을 남겼어요 💬');
        } catch (err) { showToast(err.message); }
      });

      document.getElementById('writeForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const value = (id) => document.getElementById(id).value.trim();
        try {
          await api('/api/posts', { category: value('postCategory'), title: value('postTitle'), body: value('postContent') });
          e.target.reset();
          closeWriteModal();
          activeCategory = '전체';
          updateCategoryTabsUI();
          await loadPosts();
          showToast('소중한 이야기가 등록되었어요! 🐾');
        } catch (err) { showToast(err.message); }
      });
    })();
  