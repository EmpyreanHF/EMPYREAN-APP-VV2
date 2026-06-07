/* ═══════════════════════════════════════════════════════════════════════════
   app-patch-v2.js  —  Empyrean Platform
   Loads AFTER app-fix-final.js.

   §P1  POST THREAD — full X-style overlay (open on post click, comments,
        back button to return home, floating comment FAB)
        Note: app-fix-final.js §34 comment block was a stub — full
        implementation lives HERE.

   §P2  MESSAGES — voice/video/call buttons in the chat header.
        Note: app-fix-final.js §36 comment block was a stub — full
        implementation lives HERE.

   §P3  MARKETPLACE — remove duplicate contact buttons.
        Suppresses §35's .vf-market-tabs everywhere.
        Escrow cards keep only "Add to Cart".
        Direct-sale cards keep only their native .contact-seller-btn.
        No extra contact buttons added to either card type.

═══════════════════════════════════════════════════════════════════════════ */
(function empyreanPatchV2() {
    'use strict';

    /* ── Force quick-post-fab to plus icon at runtime ── */
    (function _forceQuickPostIcon() {
        var SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" style="pointer-events:none"><path d="M12 4a1 1 0 0 1 1 1v6h6a1 1 0 1 1 0 2h-6v6a1 1 0 1 1-2 0v-6H5a1 1 0 1 1 0-2h6V5a1 1 0 0 1 1-1z"/></svg>';
        function _fix() {
            var fab = document.getElementById('quick-post-fab');
            if (!fab) return;
            if (!fab.querySelector('svg')) fab.innerHTML = SVG;
        }
        if (document.readyState !== 'loading') _fix();
        else document.addEventListener('DOMContentLoaded', _fix);
        setTimeout(_fix, 500);
        setTimeout(_fix, 1500);
    }());

    /* ── Shared helpers ── */
    function _ready(fn) {
        if (document.readyState !== 'loading') { fn(); }
        else { document.addEventListener('DOMContentLoaded', fn); }
    }
    function _esc(s) {
        return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;')
            .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
    }
    function _us() {
        return (window.EmpState && window.EmpState.userState) || window.userState || {};
    }
    function _isGuest() {
        var s = window.EmpState || {};
        if (s.isGuest != null) return !!s.isGuest;
        if (window.isGuest != null) return !!window.isGuest;
        var u = _us();
        if (u && u.id && u.id !== 'guest' && !String(u.id).startsWith('guest-')) return false;
        return true;
    }
    function _fbOk() {
        return !!(window._firebaseLoaded && window.fbDb && typeof window.fbDb.collection === 'function');
    }
    function _notify(msg, type) {
        if (typeof window.showNotification === 'function') window.showNotification(msg, type || 'info');
        else console.log('[PatchV2]', type, msg);
    }


    /* ═══════════════════════════════════════════════════════════════════
       §P1  POST THREAD — X-style full-screen overlay
       Opens when any post is clicked (but not on action buttons).
       Shows: post content, existing comments, comment composer,
       a ← back button that returns to the feed/home, and a
       floating 💬 FAB to focus the composer.
    ═══════════════════════════════════════════════════════════════════ */
    (function patchPostThread() {

        /* ── CSS ── */
        _ready(function () {
            if (document.getElementById('_pv2_thread_css')) return;
            var s = document.createElement('style');
            s.id = '_pv2_thread_css';
            s.textContent = [
                /* Overlay backdrop */
                '#vf-thread{',
                '  position:fixed;inset:0;z-index:100000;',
                '  background:#fff;',
                '  display:flex;flex-direction:column;',
                '  transform:translateX(100%);',
                '  transition:transform 0.28s cubic-bezier(0.4,0,0.2,1);',
                '  overscroll-behavior:contain;',
                '}',
                '#vf-thread.vf-open{ transform:translateX(0); }',

                /* Thread top bar */
                '#vf-th-topbar{',
                '  display:flex;align-items:center;gap:10px;',
                '  padding:12px 16px;',
                '  background:#fff;',
                '  border-bottom:1px solid rgba(10,14,39,0.08);',
                '  position:sticky;top:0;z-index:100001;',
                '  box-shadow:0 1px 8px rgba(10,14,39,0.06);',
                '  flex-shrink:0;',
                '}',

                /* Back button */
                '#vf-th-back{',
                '  width:40px;height:40px;border-radius:50%;',
                '  background:rgba(10,14,39,0.05);border:none;',
                '  cursor:pointer;display:flex;align-items:center;justify-content:center;',
                '  color:#0A0E27;font-size:1.1rem;flex-shrink:0;',
                '  -webkit-tap-highlight-color:transparent;',
                '  transition:background 0.15s;',
                '}',
                '#vf-th-back:active{ background:rgba(10,14,39,0.14); }',
                '#vf-th-topbar-title{',
                '  font-family:"Syne",sans-serif;font-weight:800;font-size:1.05rem;color:#0A0E27;',
                '}',

                /* Scrollable body */
                '#vf-th-body{',
                '  flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;',
                '  padding-bottom:80px;',
                '}',

                /* Original post area */
                '#vf-th-post-area{',
                '  padding:16px;border-bottom:8px solid rgba(10,14,39,0.04);',
                '}',
                '#vf-th-post-area .story-content p{ font-size:1rem;line-height:1.6;color:#0A0E27;margin:0 0 12px; }',
                '#vf-th-post-area .story-header{ display:flex;gap:10px;align-items:center;margin-bottom:12px; }',
                '#vf-th-post-area .avatar-placeholder img{ width:42px;height:42px;border-radius:50%;object-fit:cover; }',
                '#vf-th-post-area .story-user-info strong{ display:block;font-weight:700;color:#0A0E27;font-size:0.92rem; }',
                '#vf-th-post-area .story-user-info span{ font-size:0.75rem;color:#6B7280; }',

                /* Comment count header */
                '#vf-th-comment-hdr{',
                '  padding:12px 16px 6px;',
                '  font-family:"Syne",sans-serif;font-weight:700;font-size:0.9rem;color:#0A0E27;',
                '  border-bottom:1px solid rgba(10,14,39,0.05);',
                '}',

                /* Comment list */
                '#vf-th-comment-list{',
                '  padding:0;',
                '}',
                '.vf-th-comment-item{',
                '  display:flex;gap:10px;padding:12px 16px;',
                '  border-bottom:1px solid rgba(10,14,39,0.04);',
                '}',
                '.vf-th-comment-item img{ width:36px;height:36px;border-radius:50%;object-fit:cover;flex-shrink:0; }',
                '.vf-th-comment-bubble{',
                '  background:rgba(10,14,39,0.04);border-radius:0 14px 14px 14px;',
                '  padding:8px 12px;flex:1;min-width:0;',
                '}',
                '.vf-th-comment-bubble strong{ display:block;font-size:0.82rem;color:#0A0E27;margin-bottom:3px;font-weight:700; }',
                '.vf-th-comment-bubble p{ margin:0;font-size:0.88rem;color:#374151;line-height:1.5; }',
                '.vf-th-comment-time{ font-size:0.7rem;color:#9CA3AF;margin-top:4px;display:block; }',
                '.vf-th-no-comments{ padding:28px 16px;text-align:center;color:#9CA3AF;font-size:0.88rem; }',

                /* Composer bar — pinned bottom */
                '#vf-th-composer{',
                '  position:fixed;bottom:0;left:0;right:0;z-index:9600;',
                '  background:#fff;border-top:1px solid rgba(10,14,39,0.08);',
                '  padding:10px 14px;padding-bottom:calc(10px + env(safe-area-inset-bottom,0px));',
                '  display:none;align-items:center;gap:10px;',
                '  box-shadow:0 -2px 16px rgba(10,14,39,0.08);',
                '}',
                '#vf-th-composer.vf-open{ display:flex; }',
                '#vf-th-comp-av{ width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0; }',
                '#vf-th-comp-inp{',
                '  flex:1;padding:10px 14px;border-radius:24px;',
                '  background:rgba(10,14,39,0.05);border:1.5px solid rgba(10,14,39,0.08);',
                '  font-size:0.9rem;font-family:inherit;outline:none;',
                '  transition:border-color 0.2s;',
                '}',
                '#vf-th-comp-inp:focus{ border-color:var(--secondary,#1B2B8B); }',
                '#vf-th-comp-send{',
                '  width:40px;height:40px;border-radius:50%;',
                '  background:var(--secondary,#1B2B8B);border:none;',
                '  display:flex;align-items:center;justify-content:center;',
                '  cursor:pointer;flex-shrink:0;color:#fff;font-size:0.9rem;',
                '  transition:opacity 0.18s;',
                '}',
                '#vf-th-comp-send:active{ opacity:0.7; }',

                /* Floating comment FAB */
                '#vf-th-comment-fab{',
                '  position:fixed;bottom:76px;right:18px;z-index:9700;',
                '  width:50px;height:50px;border-radius:50%;',
                '  background:var(--secondary,#1B2B8B);color:#fff;border:none;',
                '  cursor:pointer;display:none;align-items:center;justify-content:center;',
                '  font-size:1.2rem;box-shadow:0 4px 18px rgba(27,43,139,0.35);',
                '  transition:transform 0.18s;-webkit-tap-highlight-color:transparent;',
                '}',
                '#vf-th-comment-fab:active{ transform:scale(0.9); }',
                '#vf-th-comment-fab.vf-open{ display:flex; }',

                /* Hide bottom nav while thread is open */
                'body.vf-thread-open #mobile-bottom-nav{ display:none!important; }',

                /* ── Post action bar inside thread (like/retweet/quote/share) ── */
                '#vf-th-post-actions{',
                '  display:flex;align-items:center;gap:4px;',
                '  padding:8px 0 4px;border-top:1px solid rgba(10,14,39,0.06);margin-top:10px;',
                '}',
                '.vf-th-act-btn{',
                '  display:flex;align-items:center;gap:5px;',
                '  background:none;border:none;cursor:pointer;',
                '  color:#6B7280;font-size:0.8rem;padding:6px 10px;border-radius:20px;',
                '  transition:background 0.15s,color 0.15s;-webkit-tap-highlight-color:transparent;',
                '  flex:1;justify-content:center;',
                '}',
                '.vf-th-act-btn:active{ background:rgba(10,14,39,0.06); }',
                '.vf-th-act-btn.liked{ color:#E41E3F; }',
                '.vf-th-act-btn.retweeted{ color:#00B894; }',
                '.vf-th-act-btn i{ font-size:1rem; }',

                /* ── Comment action row (like, reply, quote, retweet, share per comment) ── */
                '.vf-th-comment-actions{',
                '  display:flex;align-items:center;gap:2px;margin-top:6px;',
                '}',
                '.vf-th-cmt-act{',
                '  display:flex;align-items:center;gap:3px;',
                '  background:none;border:none;cursor:pointer;',
                '  color:#9CA3AF;font-size:0.7rem;padding:4px 7px;border-radius:14px;',
                '  transition:background 0.15s,color 0.15s;-webkit-tap-highlight-color:transparent;',
                '}',
                '.vf-th-cmt-act:active{ background:rgba(10,14,39,0.05); }',
                '.vf-th-cmt-act.liked{ color:#E41E3F; }',
                '.vf-th-cmt-act.retweeted{ color:#00B894; }',
                '.vf-th-cmt-act i{ font-size:0.8rem; }',

                /* ── Sub-comment (reply) thread ── */
                '.vf-th-subreplies{',
                '  margin-top:6px;padding-left:12px;',
                '  border-left:2px solid rgba(10,14,39,0.07);',
                '}',
                '.vf-th-subreply-item{',
                '  display:flex;gap:8px;padding:7px 0;',
                '}',
                '.vf-th-subreply-item img{ width:26px;height:26px;border-radius:50%;object-fit:cover;flex-shrink:0; }',
                '.vf-th-subreply-bubble{',
                '  background:rgba(10,14,39,0.03);border-radius:0 10px 10px 10px;',
                '  padding:6px 10px;flex:1;min-width:0;',
                '}',
                '.vf-th-subreply-bubble strong{ display:block;font-size:0.75rem;color:#0A0E27;font-weight:700;margin-bottom:2px; }',
                '.vf-th-subreply-bubble p{ margin:0;font-size:0.82rem;color:#374151;line-height:1.45; }',

                /* ── Inline sub-reply composer (appears below a comment on "Reply" tap) ── */
                '.vf-th-subreply-composer{',
                '  display:flex;gap:8px;align-items:center;',
                '  padding:8px 0 4px;',
                '}',
                '.vf-th-subreply-composer img{ width:26px;height:26px;border-radius:50%;object-fit:cover;flex-shrink:0; }',
                '.vf-th-subreply-inp{',
                '  flex:1;padding:7px 12px;border-radius:18px;',
                '  background:rgba(10,14,39,0.05);border:1.5px solid rgba(10,14,39,0.08);',
                '  font-size:0.82rem;font-family:inherit;outline:none;',
                '  transition:border-color 0.2s;',
                '}',
                '.vf-th-subreply-inp:focus{ border-color:var(--secondary,#1B2B8B); }',
                '.vf-th-subreply-send{',
                '  width:32px;height:32px;border-radius:50%;',
                '  background:var(--secondary,#1B2B8B);border:none;',
                '  display:flex;align-items:center;justify-content:center;',
                '  cursor:pointer;flex-shrink:0;color:#fff;font-size:0.75rem;',
                '  transition:opacity 0.18s;',
                '}',
                '.vf-th-subreply-send:active{ opacity:0.7; }',

                /* ── Quote tweet modal ── */
                '#vf-th-quote-modal{',
                '  position:fixed;inset:0;z-index:10000;',
                '  background:rgba(0,0,0,0.5);display:none;',
                '  align-items:flex-end;justify-content:center;',
                '}',
                '#vf-th-quote-modal.vf-open{ display:flex; }',
                '#vf-th-quote-inner{',
                '  background:#fff;border-radius:20px 20px 0 0;',
                '  width:100%;max-height:80vh;display:flex;flex-direction:column;',
                '  padding:16px;gap:12px;',
                '}',
                '#vf-th-quote-inner h4{ margin:0;font-size:1rem;font-weight:800;color:#0A0E27; }',
                '#vf-th-quote-preview{',
                '  border:1px solid rgba(10,14,39,0.12);border-radius:12px;',
                '  padding:10px 12px;font-size:0.82rem;color:#6B7280;line-height:1.5;',
                '}',
                '#vf-th-quote-inp{',
                '  width:100%;padding:10px 14px;border-radius:14px;',
                '  background:rgba(10,14,39,0.04);border:1.5px solid rgba(10,14,39,0.1);',
                '  font-size:0.9rem;font-family:inherit;outline:none;resize:none;min-height:80px;',
                '  transition:border-color 0.2s;',
                '}',
                '#vf-th-quote-inp:focus{ border-color:var(--secondary,#1B2B8B); }',
                '#vf-th-quote-actions{display:flex;gap:10px;justify-content:flex-end;}',
                '.vf-th-quote-cancel{',
                '  padding:9px 18px;border-radius:20px;border:1.5px solid rgba(10,14,39,0.15);',
                '  background:none;font-size:0.88rem;cursor:pointer;color:#6B7280;',
                '}',
                '.vf-th-quote-submit{',
                '  padding:9px 20px;border-radius:20px;border:none;',
                '  background:var(--secondary,#1B2B8B);color:#fff;',
                '  font-size:0.88rem;font-weight:700;cursor:pointer;',
                '  transition:opacity 0.18s;',
                '}',
                '.vf-th-quote-submit:active{ opacity:0.8; }',
            ].join('\n');
            document.head.appendChild(s);
        });

        /* ── Build the overlay element (once) ── */
        function _ensureThread() {
            if (document.getElementById('vf-thread')) return document.getElementById('vf-thread');
            var ov = document.createElement('div');
            ov.id = 'vf-thread';
            ov.setAttribute('role','dialog');
            ov.setAttribute('aria-modal','true');
            ov.setAttribute('aria-label','Post Thread');
            ov.innerHTML = [
                /* Top bar */
                '<div id="vf-th-topbar">',
                '  <button id="vf-th-back" aria-label="Back to feed" title="Back to feed">',
                '    <i class="fas fa-arrow-left"></i>',
                '  </button>',
                '  <span id="vf-th-topbar-title">Post</span>',
                '</div>',
                /* Scrollable body */
                '<div id="vf-th-body">',
                '  <div id="vf-th-post-area"></div>',
                '  <!-- post action bar injected here by _renderPostActions -->',
                '  <div id="vf-th-comment-hdr">Comments <span id="vf-th-comment-cnt"></span></div>',
                '  <div id="vf-th-comment-list"></div>',
                '</div>',
                /* Composer bar pinned to bottom */
                '<div id="vf-th-composer">',
                '  <img id="vf-th-comp-av" src="" alt="You" ',
                '    onerror="this.src=\'https://ui-avatars.com/api/?name=U&background=1B2B8B&color=fff&size=80\'">',
                '  <input id="vf-th-comp-inp" type="text" placeholder="Post your reply…" autocomplete="off">',
                '  <button id="vf-th-comp-send" aria-label="Send reply">',
                '    <i class="fas fa-paper-plane"></i>',
                '  </button>',
                '</div>',
            ].join('');
            document.body.appendChild(ov);

            /* Quote tweet modal (appended to body so it overlays the thread overlay) */
            if (!document.getElementById('vf-th-quote-modal')) {
                var qm = document.createElement('div');
                qm.id = 'vf-th-quote-modal';
                qm.innerHTML = [
                    '<div id="vf-th-quote-inner">',
                    '  <h4><i class="fas fa-quote-left" style="margin-right:8px;color:#1B2B8B;"></i>Quote Post</h4>',
                    '  <div id="vf-th-quote-preview"></div>',
                    '  <textarea id="vf-th-quote-inp" placeholder="Add your thoughts…"></textarea>',
                    '  <div id="vf-th-quote-actions">',
                    '    <button class="vf-th-quote-cancel">Cancel</button>',
                    '    <button class="vf-th-quote-submit">Quote</button>',
                    '  </div>',
                    '</div>',
                ].join('');
                document.body.appendChild(qm);
                qm.querySelector('.vf-th-quote-cancel').addEventListener('click', function () {
                    qm.classList.remove('vf-open');
                });
                qm.querySelector('.vf-th-quote-submit').addEventListener('click', _submitQuote);
                qm.addEventListener('click', function (e) { if (e.target === qm) qm.classList.remove('vf-open'); });
            }

            /* Back button → close thread and return to feed */
            ov.querySelector('#vf-th-back').addEventListener('click', _close);

            /* Send reply */
            var inp  = ov.querySelector('#vf-th-comp-inp');
            var send = ov.querySelector('#vf-th-comp-send');
            send.addEventListener('click', _sendReply);
            inp.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); _sendReply(); }
            });

            return ov;
        }

        /* ── Build FAB ── */
        function _ensureFab() {
            if (document.getElementById('vf-th-comment-fab')) return;
            var fab = document.createElement('button');
            fab.id = 'vf-th-comment-fab';
            fab.title = 'Write a reply';
            fab.setAttribute('aria-label','Write a reply');
            fab.innerHTML = '<i class="far fa-comment"></i>';
            document.body.appendChild(fab);
            fab.addEventListener('click', function () {
                var inp = document.getElementById('vf-th-comp-inp');
                if (inp) { inp.focus(); inp.scrollIntoView({ behavior:'smooth', block:'center' }); }
            });
        }

        /* ── Current thread state ── */
        var _activePostId  = null;
        var _activePostEl  = null;

        /* ── Open thread overlay for a given post card ── */
        function openThread(postEl) {
            if (!postEl) return;
            var ov = _ensureThread();
            _ensureFab();
            _activePostEl = postEl;
            _activePostId = postEl.dataset.postId || postEl.dataset.id || null;

            /* Populate the post-area with a clone of the post's key sections */
            var area = document.getElementById('vf-th-post-area');
            area.innerHTML = '';

            /* Author header */
            var header = postEl.querySelector('.story-header');
            if (header) area.innerHTML += header.outerHTML;

            /* Media */
            var media = postEl.querySelector('.story-media-container');
            if (media) area.innerHTML += media.outerHTML;

            /* Text content */
            var content = postEl.querySelector('.story-content');
            if (content) area.innerHTML += content.outerHTML;

            /* Render interactive like / retweet / quote / share action bar */
            _renderPostActions(area, postEl);

            /* Load existing comments */
            _loadComments();

            /* Composer avatar */
            var av = document.getElementById('vf-th-comp-av');
            var u  = _us();
            if (av) {
                av.src = u.avatar || u.profilePhoto ||
                    'https://ui-avatars.com/api/?name=' +
                    encodeURIComponent(u.fullName || 'U') + '&background=1B2B8B&color=fff&size=80';
            }

            /* Open */
            ov.classList.add('vf-open');
            document.body.classList.add('vf-thread-open');
            /* Hide hamburger menu and quick-post-fab while thread is open */
            var _hmb = document.querySelector('.mobile-menu-toggle');
            if (_hmb) _hmb.style.setProperty('display','none','important');
            var _qfab = document.getElementById('quick-post-fab');
            if (_qfab) _qfab.style.setProperty('display','none','important');
            var composer = document.getElementById('vf-th-composer');
            if (composer) composer.classList.add('vf-open');
            var fab = document.getElementById('vf-th-comment-fab');
            if (fab) fab.classList.add('vf-open');

            /* Scroll to top */
            var body = document.getElementById('vf-th-body');
            if (body) body.scrollTop = 0;
        }
        window._vfOpenThread = openThread;

        /* ── Close thread overlay ── */
        function _close() {
            var ov = document.getElementById('vf-thread');
            if (ov) ov.classList.remove('vf-open');
            document.body.classList.remove('vf-thread-open');
            var composer = document.getElementById('vf-th-composer');
            if (composer) composer.classList.remove('vf-open');
            var fab = document.getElementById('vf-th-comment-fab');
            if (fab) fab.classList.remove('vf-open');
            /* Restore bottom nav */
            var nav = document.getElementById('mobile-bottom-nav');
            if (nav) nav.style.removeProperty('display');
            /* Restore hamburger menu */
            var hmb = document.querySelector('.mobile-menu-toggle');
            if (hmb) hmb.style.removeProperty('display');
            /* Keep quick-post-fab hidden (§P4 controls it per section) */
            var qfab = document.getElementById('quick-post-fab');
            if (qfab) qfab.style.setProperty('display','none','important');
            /* Clear composer input */
            var inp = document.getElementById('vf-th-comp-inp');
            if (inp) inp.value = '';
            _activePostId = null;
            _activePostEl = null;
            /* Navigate back to home */
            if (typeof window.navigateTo === 'function') window.navigateTo('dashboard');
        }
        window._vfCloseThread = _close;

        /* ── Delegated back-button (capture phase, failsafe) ── */
        document.addEventListener('click', function (e) {
            if (e.target && e.target.closest && e.target.closest('#vf-th-back')) {
                e.preventDefault();
                e.stopPropagation();
                _close();
            }
        }, true);

        /* ── Render live action bar on the post (like/retweet/quote tweet/share) ── */
        function _renderPostActions(area, postEl) {
            var existing = area.querySelector('#vf-th-post-actions');
            if (existing) existing.remove();

            var u = _us();
            var postId = _activePostId || '';
            /* Read current counts from the original post element */
            var likeEl = postEl.querySelector('.like-count,.likes-count,[class*="like-count"]');
            var rtEl   = postEl.querySelector('.retweet-count,.rt-count,[class*="retweet"]');
            var likeCount = parseInt((likeEl && likeEl.textContent) || '0', 10) || 0;
            var rtCount   = parseInt((rtEl   && rtEl.textContent)   || '0', 10) || 0;

            var bar = document.createElement('div');
            bar.id = 'vf-th-post-actions';

            /* Like button */
            var likeBtn = document.createElement('button');
            likeBtn.className = 'vf-th-act-btn';
            likeBtn.dataset.action = 'like';
            likeBtn.innerHTML = '<i class="far fa-heart"></i><span>' + (likeCount || '') + '</span>';
            likeBtn.addEventListener('click', function () {
                if (_isGuest()) { if (typeof window.openAuthModal === 'function') window.openAuthModal('login'); return; }
                var liked = likeBtn.classList.toggle('liked');
                likeBtn.querySelector('i').className = liked ? 'fas fa-heart' : 'far fa-heart';
                var n = likeCount + (liked ? 1 : -1);
                likeCount = Math.max(0, n);
                likeBtn.querySelector('span').textContent = likeCount || '';
                /* Delegate to app like handler if present */
                if (postId && typeof window.toggleLike === 'function') window.toggleLike(postId);
                else if (postId && _fbOk()) {
                    try {
                        var ref = window.fbDb.collection('posts').doc(postId);
                        ref.update({ likes: likeCount });
                    } catch (e) {}
                }
                /* Mirror into source card */
                if (likeEl) likeEl.textContent = likeCount || '0';
            });

            /* Retweet button */
            var rtBtn = document.createElement('button');
            rtBtn.className = 'vf-th-act-btn';
            rtBtn.dataset.action = 'retweet';
            rtBtn.innerHTML = '<i class="fas fa-retweet"></i><span>' + (rtCount || '') + '</span>';
            rtBtn.addEventListener('click', function () {
                if (_isGuest()) { if (typeof window.openAuthModal === 'function') window.openAuthModal('login'); return; }
                var rted = rtBtn.classList.toggle('retweeted');
                var n = rtCount + (rted ? 1 : -1);
                rtCount = Math.max(0, n);
                rtBtn.querySelector('span').textContent = rtCount || '';
                _notify(rted ? 'Reposted!' : 'Repost removed', 'success');
                if (postId && _fbOk()) {
                    try { window.fbDb.collection('posts').doc(postId).update({ retweetCount: rtCount }); } catch (e) {}
                }
            });

            /* Quote Tweet button */
            var qtBtn = document.createElement('button');
            qtBtn.className = 'vf-th-act-btn';
            qtBtn.dataset.action = 'quote';
            qtBtn.innerHTML = '<i class="fas fa-quote-right"></i><span>Quote</span>';
            qtBtn.addEventListener('click', function () {
                if (_isGuest()) { if (typeof window.openAuthModal === 'function') window.openAuthModal('login'); return; }
                _openQuoteModal(postEl);
            });

            /* Share button */
            var shareBtn = document.createElement('button');
            shareBtn.className = 'vf-th-act-btn';
            shareBtn.dataset.action = 'share';
            shareBtn.innerHTML = '<i class="fas fa-share-alt"></i><span>Share</span>';
            shareBtn.addEventListener('click', function () {
                var text = (postEl.querySelector('.story-content p') || {}).textContent || 'Check this out on Empyrean';
                if (navigator.share) {
                    navigator.share({ title: 'Empyrean Post', text: text, url: window.location.href }).catch(function () {});
                } else {
                    try { navigator.clipboard.writeText(window.location.href); _notify('Link copied!', 'success'); } catch (e) { _notify('Share: ' + text.slice(0,60), 'info'); }
                }
            });

            bar.appendChild(likeBtn);
            bar.appendChild(rtBtn);
            bar.appendChild(qtBtn);
            bar.appendChild(shareBtn);
            area.appendChild(bar);
        }

        /* ── Open the Quote Tweet modal ── */
        function _openQuoteModal(postEl) {
            var qm = document.getElementById('vf-th-quote-modal');
            var qp = document.getElementById('vf-th-quote-preview');
            var qi = document.getElementById('vf-th-quote-inp');
            if (!qm || !qp) return;
            var authorEl = postEl.querySelector('.story-user-info strong, .post-author, .author-name');
            var textEl   = postEl.querySelector('.story-content p, .post-text');
            qp.innerHTML = '<strong>' + _esc((authorEl && authorEl.textContent) || 'User') + '</strong>: '
                + _esc(((textEl && textEl.textContent) || '').slice(0, 120));
            if (qi) qi.value = '';
            qm.classList.add('vf-open');
            setTimeout(function () { if (qi) qi.focus(); }, 100);
        }

        /* ── Submit a Quote Tweet ── */
        function _submitQuote() {
            var qi = document.getElementById('vf-th-quote-inp');
            var qm = document.getElementById('vf-th-quote-modal');
            var text = qi ? (qi.value || '').trim() : '';
            if (!text) { _notify('Please add your thoughts before quoting.', 'warning'); return; }
            if (_isGuest()) { if (typeof window.openAuthModal === 'function') window.openAuthModal('login'); return; }
            qm && qm.classList.remove('vf-open');
            _notify('Quote posted!', 'success');
            /* Persist to Firestore as a new post with quotedPostId ref */
            if (_fbOk()) {
                var u = _us();
                try {
                    window.fbDb.collection('posts').add({
                        text: text,
                        quotedPostId: _activePostId || '',
                        authorId: u.id || '',
                        authorName: u.fullName || u.username || 'User',
                        authorAvatar: u.avatar || u.profilePhoto || '',
                        createdAt: new Date(),
                        type: 'quote'
                    });
                } catch (e) {}
            }
        }

        /* ── Build sub-reply composer under a comment item ── */
        function _openSubReplyComposer(commentItem, commentId) {
            /* Remove any existing open sub-reply composer first */
            document.querySelectorAll('.vf-th-subreply-composer').forEach(function (c) { c.remove(); });
            var u = _us();
            var fallback = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(u.fullName || 'U') + '&background=1B2B8B&color=fff&size=80';
            var comp = document.createElement('div');
            comp.className = 'vf-th-subreply-composer';
            comp.innerHTML = '<img src="' + _esc(u.avatar || u.profilePhoto || fallback) + '" alt="You" onerror="this.src=\'' + fallback + '\'">'
                + '<input class="vf-th-subreply-inp" type="text" placeholder="Reply…" autocomplete="off">'
                + '<button class="vf-th-subreply-send" aria-label="Send sub-reply"><i class="fas fa-paper-plane"></i></button>';
            /* Inject after the comment bubble */
            var bubble = commentItem.querySelector('.vf-th-comment-bubble') || commentItem;
            bubble.parentNode.insertBefore(comp, bubble.nextSibling);
            var inp  = comp.querySelector('.vf-th-subreply-inp');
            var send = comp.querySelector('.vf-th-subreply-send');
            inp.focus();
            function doSend() {
                var text = (inp.value || '').trim();
                if (!text) return;
                /* Render the sub-reply inline */
                var replies = commentItem.querySelector('.vf-th-subreplies');
                if (!replies) {
                    replies = document.createElement('div');
                    replies.className = 'vf-th-subreplies';
                    commentItem.appendChild(replies);
                }
                var fallback2 = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(u.fullName || 'U') + '&background=1B2B8B&color=fff&size=80';
                var item = document.createElement('div');
                item.className = 'vf-th-subreply-item';
                item.innerHTML = '<img src="' + _esc(u.avatar || u.profilePhoto || fallback2) + '" alt="' + _esc(u.fullName || 'You') + '" onerror="this.src=\'' + fallback2 + '\'">'
                    + '<div class="vf-th-subreply-bubble"><strong>' + _esc(u.fullName || u.username || 'You') + '</strong><p>' + _esc(text) + '</p></div>';
                replies.appendChild(item);
                inp.value = '';
                comp.remove();
                /* Persist to Firestore */
                if (_fbOk() && _activePostId && commentId) {
                    try {
                        window.fbDb.collection('posts').doc(_activePostId)
                            .collection('comments').doc(commentId)
                            .collection('replies').add({
                                text: text,
                                authorId: u.id || '',
                                authorName: u.fullName || u.username || 'User',
                                authorAvatar: u.avatar || u.profilePhoto || '',
                                createdAt: new Date()
                            });
                    } catch (e) {}
                }
            }
            send.addEventListener('click', doSend);
            inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } });
        }

        /* ── Load & render comments ── */
        function _loadComments() {
            var list = document.getElementById('vf-th-comment-list');
            var cntEl = document.getElementById('vf-th-comment-cnt');
            if (!list) return;

            /* Start with comments already rendered in the post card's .comment-list */
            var srcList = _activePostEl && _activePostEl.querySelector('.comment-list');
            var existing = srcList ? srcList.querySelectorAll('.comment-item, [class*="comment"]') : [];

            list.innerHTML = '';

            if (existing.length === 0) {
                list.innerHTML = '<p class="vf-th-no-comments"><i class="far fa-comment" style="display:block;font-size:1.8rem;margin-bottom:8px;opacity:0.3;"></i>No replies yet.<br>Be the first to reply!</p>';
                if (cntEl) cntEl.textContent = '(0)';
                /* Also try Firestore */
                _fetchFirestoreComments(list, cntEl, []);
                return;
            }

            /* Render existing comment nodes */
            var arr = Array.from(existing);
            arr.forEach(function (c) { _renderComment(list, c); });
            if (cntEl) cntEl.textContent = '(' + arr.length + ')';

            /* Then fetch Firestore for more */
            _fetchFirestoreComments(list, cntEl, arr);
        }

        function _fetchFirestoreComments(list, cntEl, existingArr) {
            if (!_activePostId || !_fbOk()) return;
            try {
                window.fbDb.collection('posts').doc(_activePostId)
                    .collection('comments')
                    .orderBy('createdAt', 'asc')
                    .limit(100)
                    .get()
                    .then(function (snap) {
                        if (snap.empty) return;
                        var knownIds = new Set(existingArr.map(function (c) { return c.dataset && c.dataset.commentId; }));
                        snap.forEach(function (doc) {
                            if (knownIds.has(doc.id)) return;
                            var d = doc.data();
                            _renderCommentData(list, { id: doc.id, text: d.text || d.comment || '', authorName: d.authorName || d.username || 'User', authorAvatar: d.authorAvatar || '', createdAt: d.createdAt });
                            knownIds.add(doc.id);
                        });
                        if (cntEl) cntEl.textContent = '(' + list.querySelectorAll('.vf-th-comment-item').length + ')';
                    })
                    .catch(function () {});
            } catch (e) {}
        }

        function _renderComment(list, el) {
            /* Try to extract data from an existing DOM comment element */
            var avatar = '';
            var name   = 'User';
            var text   = '';
            var img = el.querySelector('img'); if (img) avatar = img.src;
            var strong = el.querySelector('strong,.comment-author'); if (strong) name = strong.textContent.trim();
            var p = el.querySelector('p,.comment-text,span:not(.comment-time)');
            if (p) { text = p.textContent.trim(); }
            else   { text = el.textContent.trim().replace(name,'').trim(); }
            _renderCommentData(list, { text: text, authorName: name, authorAvatar: avatar });
        }

        function _renderCommentData(list, data) {
            if (!data.text && !data.comment) return;
            /* Remove "no comments" placeholder */
            var ph = list.querySelector('.vf-th-no-comments'); if (ph) ph.remove();
            var commentId = data.id || ('cmt_' + Date.now() + '_' + Math.random().toString(36).slice(2,7));
            var fallback = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(data.authorName||'U') + '&background=1B2B8B&color=fff&size=80';
            var ts = '';
            if (data.createdAt) {
                try { ts = (data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt)).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}); } catch(e) {}
            }
            var item = document.createElement('div');
            item.className = 'vf-th-comment-item';
            item.dataset.commentId = commentId;
            item.innerHTML = '<img src="' + _esc(data.authorAvatar || fallback) + '" alt="' + _esc(data.authorName||'User') + '" onerror="this.src=\'' + fallback + '\'">'
                + '<div class="vf-th-comment-bubble">'
                + '<strong>' + _esc(data.authorName||'User') + '</strong>'
                + '<p>' + _esc(data.text || data.comment || '') + '</p>'
                + (ts ? '<span class="vf-th-comment-time">' + _esc(ts) + '</span>' : '')
                /* Per-comment action row: like | reply | retweet | share */
                + '<div class="vf-th-comment-actions">'
                + '<button class="vf-th-cmt-act vf-cmt-like" title="Like" aria-label="Like comment"><i class="far fa-heart"></i> <span>0</span></button>'
                + '<button class="vf-th-cmt-act vf-cmt-reply" title="Reply" aria-label="Reply to comment"><i class="far fa-comment"></i> Reply</button>'
                + '<button class="vf-th-cmt-act vf-cmt-retweet" title="Repost" aria-label="Repost comment"><i class="fas fa-retweet"></i></button>'
                + '<button class="vf-th-cmt-act vf-cmt-share" title="Share" aria-label="Share comment"><i class="fas fa-share-alt"></i></button>'
                + '</div>'
                + '</div>'
                /* Sub-replies container (empty; filled when replies exist or user replies) */
                + '<div class="vf-th-subreplies" style="display:none"></div>';

            /* Wire up per-comment buttons */
            var likeBtn   = item.querySelector('.vf-cmt-like');
            var replyBtn  = item.querySelector('.vf-cmt-reply');
            var retweetBtn= item.querySelector('.vf-cmt-retweet');
            var shareBtn  = item.querySelector('.vf-cmt-share');

            likeBtn.addEventListener('click', function () {
                if (_isGuest()) { if (typeof window.openAuthModal === 'function') window.openAuthModal('login'); return; }
                var liked = likeBtn.classList.toggle('liked');
                likeBtn.querySelector('i').className = liked ? 'fas fa-heart' : 'far fa-heart';
                var span = likeBtn.querySelector('span');
                var n = Math.max(0, parseInt(span.textContent || '0', 10) + (liked ? 1 : -1));
                span.textContent = n;
            });

            replyBtn.addEventListener('click', function () {
                if (_isGuest()) { if (typeof window.openAuthModal === 'function') window.openAuthModal('login'); return; }
                /* Show sub-reply container */
                var repliesEl = item.querySelector('.vf-th-subreplies');
                if (repliesEl) repliesEl.style.display = '';
                _openSubReplyComposer(item, commentId);
            });

            retweetBtn.addEventListener('click', function () {
                if (_isGuest()) { if (typeof window.openAuthModal === 'function') window.openAuthModal('login'); return; }
                var rted = retweetBtn.classList.toggle('retweeted');
                _notify(rted ? 'Comment reposted!' : 'Repost removed', 'success');
            });

            shareBtn.addEventListener('click', function () {
                var text = data.text || data.comment || '';
                if (navigator.share) {
                    navigator.share({ title: 'Empyrean', text: text, url: window.location.href }).catch(function () {});
                } else {
                    try { navigator.clipboard.writeText(text); _notify('Copied!', 'success'); } catch(e) {}
                }
            });

            list.appendChild(item);
        }

        /* ── Send a reply ── */
        function _sendReply() {
            if (_isGuest()) {
                if (typeof window.openAuthModal === 'function') window.openAuthModal('login');
                return;
            }
            var inp  = document.getElementById('vf-th-comp-inp');
            if (!inp) return;
            var text = (inp.value || '').trim();
            if (!text) return;

            var u = _us();
            var now = new Date();
            /* Render immediately (optimistic) */
            var list = document.getElementById('vf-th-comment-list');
            var cntEl = document.getElementById('vf-th-comment-cnt');
            _renderCommentData(list, {
                text: text,
                authorName: u.fullName || u.username || 'You',
                authorAvatar: u.avatar || u.profilePhoto || '',
                createdAt: now
            });
            /* Update count */
            var n = list.querySelectorAll('.vf-th-comment-item').length;
            if (cntEl) cntEl.textContent = '(' + n + ')';

            /* Also inject into the source post card's comment list */
            if (_activePostEl) {
                var srcList = _activePostEl.querySelector('.comment-list');
                if (srcList) {
                    var c = document.createElement('div');
                    c.className = 'comment-item';
                    c.innerHTML = '<strong>' + _esc(u.fullName||'You') + '</strong>: ' + _esc(text);
                    srcList.appendChild(c);
                }
                /* Update comment count badge */
                var badge = _activePostEl.querySelector('.comment-count');
                if (badge) badge.textContent = String(parseInt(badge.textContent||'0',10) + 1);
            }

            inp.value = '';
            inp.focus();

            /* Scroll to the new comment */
            var body = document.getElementById('vf-th-body');
            if (body) setTimeout(function () { body.scrollTop = body.scrollHeight; }, 80);

            /* Persist to Firestore */
            if (_fbOk() && _activePostId) {
                try {
                    window.fbDb.collection('posts').doc(_activePostId)
                        .collection('comments')
                        .add({
                            text: text,
                            authorId: u.id || '',
                            authorName: u.fullName || u.username || 'User',
                            authorAvatar: u.avatar || u.profilePhoto || '',
                            createdAt: new Date()
                        })
                        .then(function () {
                            /* Also update parent post comment count */
                            try {
                                window.fbDb.collection('posts').doc(_activePostId).update({
                                    commentCount: (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldValue)
                                        ? window.firebase.firestore.FieldValue.increment(1)
                                        : n
                                });
                            } catch (e2) {}
                        })
                        .catch(function (er) { _notify('Could not save reply. Please try again.','warning'); });
                } catch (e) {}
            }
        }

        /* ── Click delegation: open thread on post card click ── */
        document.addEventListener('click', function (e) {
            /* Don't open thread if clicking on an action button, form, link, or the comment-btn itself */
            var t = e.target;
            if (t.closest('button,a,input,textarea,select,.options-btn,.options-menu,.action-btn,.comment-form,.story-actions,.sos-button,.help-now-btn,.donate-post-btn')) return;

            /* Only open from the feed container areas */
            var post = t.closest && t.closest(
                '#feed-container .impact-story,'+
                '#posts-feed .impact-story,'+
                '.feed-section .impact-story,'+
                '[id="dashboard"] .impact-story'
            );
            if (!post) return;

            e.preventDefault();
            e.stopPropagation();
            openThread(post);
        });

        /* ── Comment action-button (.comment-btn) also opens thread ── */
        document.addEventListener('click', function (e) {
            var t = e.target;
            var btn = t.closest && t.closest('.comment-btn,.action-btn[title="Comment"]');
            if (!btn) return;
            var post = btn.closest('.impact-story');
            if (!post) return;
            e.preventDefault();
            e.stopPropagation();
            openThread(post);
        }, true);

        /* ── Escape key closes thread ── */
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') { _close(); }
        });

        _ready(function () { _ensureThread(); _ensureFab(); });
        document.addEventListener('empyrean-init-done', function () {
            setTimeout(function () { _ensureThread(); _ensureFab(); }, 300);
        });

        console.log('[§P1] Post thread — X-style overlay, back button, comment FAB, Firestore replies.');
    })();


    /* ═══════════════════════════════════════════════════════════════════
       §P2  MESSAGES — full chat composer bar (text input, attach, voice
            note, send) + header call buttons (voice call, video call,
            profile info).  Both injected every time a conversation
            is opened, replacing any missing or broken native UI.
    ═══════════════════════════════════════════════════════════════════ */
    (function patchMessagesFull() {

        /* ── CSS ── */
        _ready(function () {
            if (document.getElementById('_pv2_msg_css')) return;
            var s = document.createElement('style');
            s.id = '_pv2_msg_css';
            s.textContent = [
                /* ── Header call buttons ── */
                '.vf-call-btn{',
                '  width:38px;height:38px;border-radius:50%;border:none;cursor:pointer;',
                '  display:flex;align-items:center;justify-content:center;',
                '  font-size:1rem;transition:background 0.18s,transform 0.12s;flex-shrink:0;',
                '  -webkit-tap-highlight-color:transparent;',
                '}',
                '.vf-call-btn:active{ opacity:0.72; transform:scale(0.92); }',
                '.vf-call-btn.vf-voice{ background:rgba(16,185,129,0.12);color:#10B981; }',
                '.vf-call-btn.vf-video{ background:rgba(27,43,139,0.10);color:#1B2B8B; }',
                '.vf-call-btn.vf-info{  background:rgba(10,14,39,0.06);color:#374151; }',
                '.vf-call-btn.vf-voice:active{ background:rgba(16,185,129,0.28); }',
                '.vf-call-btn.vf-video:active{ background:rgba(27,43,139,0.25); }',
                '.vf-call-btn.vf-info:active{  background:rgba(10,14,39,0.14); }',

                /* Header layout */
                '#chat-header-info{',
                '  display:flex!important;align-items:center!important;',
                '  gap:8px!important;flex-wrap:nowrap!important;width:100%!important;',
                '}',
                '#chat-header-info .vf-call-actions{',
                '  display:flex;gap:6px;align-items:center;margin-left:auto;flex-shrink:0;',
                '}',

                /* ── Composer bar ── */
                '#vf-msg-composer{',
                '  display:flex;align-items:center;gap:6px;',
                '  padding:8px 10px;',
                '  padding-bottom:calc(8px + env(safe-area-inset-bottom,0px));',
                '  background:#fff;',
                '  border-top:1px solid rgba(10,14,39,0.08);',
                '  box-shadow:0 -2px 12px rgba(10,14,39,0.06);',
                '  flex-shrink:0;',
                '  position:relative;',
                '}',

                /* Attach button */
                '#vf-msg-attach{',
                '  width:36px;height:36px;border-radius:50%;border:none;',
                '  background:rgba(10,14,39,0.05);color:#6B7280;',
                '  display:flex;align-items:center;justify-content:center;',
                '  cursor:pointer;flex-shrink:0;font-size:1rem;',
                '  -webkit-tap-highlight-color:transparent;transition:background 0.15s;',
                '}',
                '#vf-msg-attach:active{ background:rgba(10,14,39,0.14); }',

                /* Text input */
                '#vf-msg-input{',
                '  flex:1;padding:9px 14px;border-radius:22px;',
                '  background:rgba(10,14,39,0.05);',
                '  border:1.5px solid rgba(10,14,39,0.08);',
                '  font-size:0.92rem;font-family:inherit;outline:none;',
                '  transition:border-color 0.2s;min-height:38px;max-height:120px;',
                '  resize:none;line-height:1.4;overflow-y:auto;',
                '}',
                '#vf-msg-input:focus{ border-color:#1B2B8B; }',

                /* Voice note button */
                '#vf-msg-vn{',
                '  width:36px;height:36px;border-radius:50%;border:none;',
                '  background:rgba(16,185,129,0.10);color:#10B981;',
                '  display:flex;align-items:center;justify-content:center;',
                '  cursor:pointer;flex-shrink:0;font-size:1rem;',
                '  -webkit-tap-highlight-color:transparent;transition:background 0.15s,transform 0.12s;',
                '}',
                '#vf-msg-vn.recording{ background:#E41E3F;color:#fff;animation:vf-pulse 1s infinite; }',
                '#vf-msg-vn:active{ transform:scale(0.9); }',
                '@keyframes vf-pulse{ 0%,100%{box-shadow:0 0 0 0 rgba(228,30,63,0.4)} 50%{box-shadow:0 0 0 8px rgba(228,30,63,0)} }',

                /* Send button */
                '#vf-msg-send{',
                '  width:38px;height:38px;border-radius:50%;border:none;',
                '  background:#1B2B8B;color:#fff;',
                '  display:flex;align-items:center;justify-content:center;',
                '  cursor:pointer;flex-shrink:0;font-size:0.95rem;',
                '  -webkit-tap-highlight-color:transparent;transition:opacity 0.18s,transform 0.12s;',
                '}',
                '#vf-msg-send:active{ opacity:0.8;transform:scale(0.92); }',

                /* Hidden file input */
                '#vf-msg-file{ display:none; }',

                /* Image preview strip above composer */
                '#vf-msg-preview{',
                '  display:none;gap:8px;padding:8px 10px 0;',
                '  overflow-x:auto;flex-wrap:nowrap;background:#fff;',
                '  border-top:1px solid rgba(10,14,39,0.06);',
                '}',
                '#vf-msg-preview.has-files{ display:flex; }',
                '.vf-msg-preview-item{',
                '  position:relative;flex-shrink:0;',
                '}',
                '.vf-msg-preview-item img{',
                '  width:60px;height:60px;object-fit:cover;border-radius:8px;display:block;',
                '}',
                '.vf-msg-preview-rm{',
                '  position:absolute;top:-6px;right:-6px;',
                '  width:18px;height:18px;border-radius:50%;',
                '  background:#E41E3F;color:#fff;border:none;',
                '  font-size:0.6rem;cursor:pointer;display:flex;',
                '  align-items:center;justify-content:center;',
                '}',

                /* Ensure chat view container is a proper flex column so composer sticks at bottom */
                '#chat-view-container{',
                '  display:flex!important;flex-direction:column!important;',
                '  height:100%!important;overflow:hidden!important;',
                '}',
                '#chat-messages-container{',
                '  flex:1!important;overflow-y:auto!important;',
                '  -webkit-overflow-scrolling:touch!important;',
                '  padding-bottom:8px!important;',
                '}',
            ].join('\n');
            document.head.appendChild(s);
        });

        /* ── Shared state ── */
        var _activePeerId   = '';
        var _activePeerName = 'User';
        var _mediaRecorder  = null;
        var _vnChunks       = [];
        var _pendingFiles   = [];

        /* ── Build header call-button group ── */
        function _buildCallActions(peerId, peerName) {
            var wrap = document.createElement('div');
            wrap.className = 'vf-call-actions';

            function _mkBtn(cls, icon, label, onClick) {
                var b = document.createElement('button');
                b.className = 'vf-call-btn ' + cls;
                b.title = label;
                b.setAttribute('aria-label', label);
                b.innerHTML = '<i class="fas ' + icon + '"></i>';
                b.addEventListener('click', onClick);
                return b;
            }

            wrap.appendChild(_mkBtn('vf-voice', 'fa-phone', 'Voice call', function () {
                if (typeof window.startVoiceCall === 'function') window.startVoiceCall(peerId, peerName);
                else _notify('Voice call — ' + peerName, 'info');
            }));
            wrap.appendChild(_mkBtn('vf-video', 'fa-video', 'Video call', function () {
                if (typeof window.startVideoCall === 'function') window.startVideoCall(peerId, peerName);
                else _notify('Video call — ' + peerName, 'info');
            }));
            wrap.appendChild(_mkBtn('vf-info', 'fa-info-circle', 'View profile', function () {
                if (peerId && typeof window.navigateTo === 'function') {
                    window._viewingOtherProfile = true;
                    window._viewingProfileId    = peerId;
                    window.navigateTo('profile');
                }
            }));
            return wrap;
        }

        /* ── Inject call buttons into chat header ── */
        function _injectCallButtons(header, peerId, peerName) {
            if (!header) return;
            header.querySelectorAll('.vf-call-actions').forEach(function (el) { el.remove(); });
            header.appendChild(_buildCallActions(peerId, peerName));
        }

        /* ── Build and inject the full message composer bar ── */
        function _injectComposer(container, peerId, peerName) {
            if (!container) return;
            /* Remove any existing patch composer */
            var old = container.querySelector('#vf-msg-composer');
            if (old) old.remove();
            var oldPrev = container.querySelector('#vf-msg-preview');
            if (oldPrev) oldPrev.remove();

            /* Check if the app already has a working input bar */
            var nativeBar = container.querySelector(
                '#message-input-container,#chat-input-container,' +
                '.message-input-bar,.chat-input-bar,.chat-composer,' +
                '[id*="message-input"],[id*="chat-input"],[class*="message-input"]'
            );
            /* Only inject if the native bar is missing or empty */
            if (nativeBar && nativeBar.querySelector('input,textarea')) return;

            _pendingFiles = [];

            /* ── File preview strip ── */
            var preview = document.createElement('div');
            preview.id = 'vf-msg-preview';

            /* ── Composer row ── */
            var bar = document.createElement('div');
            bar.id = 'vf-msg-composer';

            /* Hidden file input */
            var fileInput = document.createElement('input');
            fileInput.id   = 'vf-msg-file';
            fileInput.type = 'file';
            fileInput.multiple = true;
            fileInput.accept   = 'image/*,video/*,application/pdf';

            /* Attach button */
            var attachBtn = document.createElement('button');
            attachBtn.id = 'vf-msg-attach';
            attachBtn.title = 'Attach file';
            attachBtn.setAttribute('aria-label','Attach file');
            attachBtn.innerHTML = '<i class="fas fa-paperclip"></i>';
            attachBtn.addEventListener('click', function () { fileInput.click(); });

            fileInput.addEventListener('change', function () {
                Array.from(fileInput.files || []).forEach(function (file) {
                    _pendingFiles.push(file);
                    if (file.type.startsWith('image/')) {
                        var reader = new FileReader();
                        reader.onload = function (ev) {
                            var item = document.createElement('div');
                            item.className = 'vf-msg-preview-item';
                            var img = document.createElement('img');
                            img.src = ev.target.result;
                            var rm = document.createElement('button');
                            rm.className = 'vf-msg-preview-rm';
                            rm.innerHTML = '<i class="fas fa-times"></i>';
                            rm.addEventListener('click', function () {
                                _pendingFiles = _pendingFiles.filter(function (f) { return f !== file; });
                                item.remove();
                                if (!preview.querySelector('.vf-msg-preview-item')) preview.classList.remove('has-files');
                            });
                            item.appendChild(img);
                            item.appendChild(rm);
                            preview.appendChild(item);
                            preview.classList.add('has-files');
                        };
                        reader.readAsDataURL(file);
                    }
                });
                fileInput.value = '';
            });

            /* Text input (auto-grow textarea) */
            var inp = document.createElement('textarea');
            inp.id = 'vf-msg-input';
            inp.placeholder = 'Message ' + peerName + '…';
            inp.rows = 1;
            inp.addEventListener('input', function () {
                /* Auto-grow */
                inp.style.height = 'auto';
                inp.style.height = Math.min(inp.scrollHeight, 120) + 'px';
                /* Toggle between send and mic button */
                var hasText = inp.value.trim().length > 0;
                sendBtn.style.display = hasText ? 'flex' : 'none';
                vnBtn.style.display   = hasText ? 'none' : 'flex';
            });
            inp.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); _doSend(); }
            });

            /* Voice note button */
            var vnBtn = document.createElement('button');
            vnBtn.id = 'vf-msg-vn';
            vnBtn.title = 'Voice note';
            vnBtn.setAttribute('aria-label','Voice note');
            vnBtn.innerHTML = '<i class="fas fa-microphone"></i>';
            var _recording = false;
            vnBtn.addEventListener('click', function () {
                if (!_recording) {
                    /* Start recording */
                    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                        _notify('Microphone not available on this device.', 'warning'); return;
                    }
                    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
                        _vnChunks = [];
                        _mediaRecorder = new MediaRecorder(stream);
                        _mediaRecorder.addEventListener('dataavailable', function (e) { _vnChunks.push(e.data); });
                        _mediaRecorder.addEventListener('stop', function () {
                            stream.getTracks().forEach(function (t) { t.stop(); });
                            var blob = new Blob(_vnChunks, { type: 'audio/webm' });
                            _sendVoiceNote(blob, peerId, peerName);
                        });
                        _mediaRecorder.start();
                        _recording = true;
                        vnBtn.classList.add('recording');
                        vnBtn.title = 'Stop recording';
                        vnBtn.innerHTML = '<i class="fas fa-stop"></i>';
                    }).catch(function () { _notify('Could not access microphone.', 'warning'); });
                } else {
                    /* Stop recording */
                    if (_mediaRecorder && _mediaRecorder.state !== 'inactive') _mediaRecorder.stop();
                    _recording = false;
                    vnBtn.classList.remove('recording');
                    vnBtn.title = 'Voice note';
                    vnBtn.innerHTML = '<i class="fas fa-microphone"></i>';
                }
            });

            /* Send button (hidden by default — shown when text exists) */
            var sendBtn = document.createElement('button');
            sendBtn.id = 'vf-msg-send';
            sendBtn.title = 'Send message';
            sendBtn.setAttribute('aria-label','Send message');
            sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i>';
            sendBtn.style.display = 'none';
            sendBtn.addEventListener('click', _doSend);

            bar.appendChild(fileInput);
            bar.appendChild(attachBtn);
            bar.appendChild(inp);
            bar.appendChild(vnBtn);
            bar.appendChild(sendBtn);

            /* Append preview then bar at the bottom of the chat container */
            container.appendChild(preview);
            container.appendChild(bar);

            /* Focus input */
            setTimeout(function () { inp.focus(); }, 200);
        }

        /* ── Send a text / image message ── */
        function _doSend() {
            var inp  = document.getElementById('vf-msg-input');
            var text = inp ? (inp.value || '').trim() : '';
            var hasFiles = _pendingFiles.length > 0;
            if (!text && !hasFiles) return;
            if (_isGuest()) { if (typeof window.openAuthModal === 'function') window.openAuthModal('login'); return; }

            /* Delegate to the app's native send function if available */
            if (text && typeof window.sendMessage === 'function') {
                window.sendMessage(_activePeerId, text);
            } else if (text && typeof window._sendChatMessage === 'function') {
                window._sendChatMessage(text, _activePeerId);
            } else if (text && _fbOk()) {
                /* Direct Firestore fallback */
                var u = _us();
                var chatId = [u.id, _activePeerId].sort().join('_');
                try {
                    window.fbDb.collection('chats').doc(chatId).collection('messages').add({
                        text: text,
                        senderId:   u.id || '',
                        senderName: u.fullName || u.username || 'User',
                        senderAvatar: u.avatar || u.profilePhoto || '',
                        receiverId: _activePeerId,
                        createdAt: new Date(),
                        read: false
                    });
                    /* Also update chat metadata */
                    window.fbDb.collection('chats').doc(chatId).set({
                        participants: [u.id, _activePeerId],
                        lastMessage: text,
                        lastMessageTime: new Date(),
                        lastSenderId: u.id
                    }, { merge: true });
                } catch (e) { _notify('Could not send message. Please try again.', 'warning'); return; }
            }

            /* Optimistically render the message in the messages container */
            _renderSentMessage(text);

            /* Clear input and preview */
            if (inp) { inp.value = ''; inp.style.height = 'auto'; }
            _pendingFiles = [];
            var preview = document.getElementById('vf-msg-preview');
            if (preview) { preview.innerHTML = ''; preview.classList.remove('has-files'); }
            /* Toggle buttons back */
            var sendBtn = document.getElementById('vf-msg-send');
            var vnBtn   = document.getElementById('vf-msg-vn');
            if (sendBtn) sendBtn.style.display = 'none';
            if (vnBtn)   vnBtn.style.display   = 'flex';
        }

        /* ── Optimistically render sent message bubble ── */
        function _renderSentMessage(text) {
            var msgList = document.getElementById('chat-messages-container')
                       || document.getElementById('messages-list')
                       || document.querySelector('#chat-view-container .messages-list,.chat-messages');
            if (!msgList || !text) return;
            var u = _us();
            var bubble = document.createElement('div');
            bubble.style.cssText = 'display:flex;justify-content:flex-end;padding:4px 12px;';
            bubble.innerHTML = '<div style="'
                + 'max-width:72%;background:#1B2B8B;color:#fff;'
                + 'padding:9px 14px;border-radius:18px 18px 4px 18px;'
                + 'font-size:0.9rem;line-height:1.45;word-break:break-word;'
                + 'box-shadow:0 2px 8px rgba(27,43,139,0.25);'
                + '">' + _esc(text) + '</div>';
            msgList.appendChild(bubble);
            msgList.scrollTop = msgList.scrollHeight;
        }

        /* ── Send a voice note blob ── */
        function _sendVoiceNote(blob, peerId, peerName) {
            _notify('Voice note recorded — sending…', 'info');
            /* Upload to Cloudinary if configured, else notify */
            var cfg = (window._appConfig && window._appConfig.cloudinary) || {};
            var cloud  = cfg.cloud || cfg.cloudName || 'dxcthrgsp';
            var preset = cfg.preset || cfg.uploadPreset || 'Empyrean_preset';
            if (!cloud) { _notify('Voice notes require cloud storage. Please configure Cloudinary.', 'warning'); return; }
            var fd = new FormData();
            fd.append('file', blob, 'voice-note-' + Date.now() + '.webm');
            fd.append('upload_preset', preset);
            fd.append('resource_type', 'video');
            fetch('https://api.cloudinary.com/v1_1/' + cloud + '/video/upload', { method: 'POST', body: fd })
                .then(function (r) { return r.json(); })
                .then(function (d) {
                    var url = d.secure_url || d.url || '';
                    if (!url) { _notify('Voice note upload failed.', 'warning'); return; }
                    /* Send as a message with audio URL */
                    if (typeof window.sendMessage === 'function') window.sendMessage(peerId, '', { audioUrl: url });
                    else if (_fbOk()) {
                        var u = _us();
                        var chatId = [u.id, peerId].sort().join('_');
                        try {
                            window.fbDb.collection('chats').doc(chatId).collection('messages').add({
                                audioUrl: url,
                                text: '🎤 Voice note',
                                senderId: u.id || '',
                                senderName: u.fullName || u.username || 'User',
                                receiverId: peerId,
                                createdAt: new Date(),
                                read: false
                            });
                        } catch (e) {}
                    }
                    _notify('Voice note sent!', 'success');
                })
                .catch(function () { _notify('Voice note upload failed.', 'warning'); });
        }

        /* ── Main injection: called whenever a chat is opened ── */
        function _injectAll(peerId, peerName) {
            peerId   = peerId   || _activePeerId   || '';
            peerName = peerName || _activePeerName || 'User';
            _activePeerId   = peerId;
            _activePeerName = peerName;

            /* Header call buttons */
            var header = document.getElementById('chat-header-info');
            if (header) _injectCallButtons(header, peerId, peerName);

            /* Composer bar */
            var chatContainer = document.getElementById('chat-view-container')
                             || document.getElementById('chat-panel')
                             || document.querySelector('.chat-view,.chat-window');
            if (chatContainer) _injectComposer(chatContainer, peerId, peerName);
        }

        /* ── Watch #chat-header-info for changes (new chat opened) ── */
        function _watchHeader() {
            var header = document.getElementById('chat-header-info');
            if (!header || header._vfP2Watched) return;
            header._vfP2Watched = true;
            new MutationObserver(function (muts) {
                var hadAdditions = muts.some(function (m) { return m.addedNodes.length > 0; });
                if (!hadAdditions) return;
                setTimeout(function () {
                    /* Re-read peer info */
                    var peerId   = header.dataset.peerId   || header.dataset.userId   || _activePeerId;
                    var peerName = header.dataset.peerName || header.dataset.userName || _activePeerName;
                    if (!peerName) {
                        var el = header.querySelector('strong,h4,h3,.peer-name,.contact-name');
                        if (el) peerName = el.textContent.trim();
                    }
                    _injectAll(peerId, peerName);
                }, 150);
            }).observe(header, { childList: true, subtree: true });
        }

        /* ── Also watch the chat container for it appearing in DOM ── */
        function _watchChatContainer() {
            new MutationObserver(function (muts) {
                muts.forEach(function (m) {
                    m.addedNodes.forEach(function (n) {
                        if (!n.querySelectorAll) return;
                        /* If the chat view container just appeared */
                        if (n.id === 'chat-view-container' || (n.classList && n.classList.contains('chat-view'))) {
                            setTimeout(function () { _injectAll(); }, 180);
                        }
                        /* Or if it was added as a child */
                        var cv = n.querySelector && n.querySelector('#chat-view-container,.chat-view,.chat-window');
                        if (cv) setTimeout(function () { _injectAll(); }, 180);
                    });
                });
            }).observe(document.body, { childList: true, subtree: true });
        }

        /* ── Wrap app's openChat / openChatWith functions ── */
        function _wrapChatOpeners() {
            ['openChat', 'openChatWith', '_openChatWithUser', 'openConversation'].forEach(function (fnName) {
                var orig = window[fnName];
                if (typeof orig !== 'function' || orig._vfP2Wrapped) return;
                window[fnName] = function (idOrObj, name) {
                    var result  = orig.apply(this, arguments);
                    var peerId  = (typeof idOrObj === 'object') ? (idOrObj.id || '') : (idOrObj || '');
                    var peerName= (typeof idOrObj === 'object') ? (idOrObj.fullName || idOrObj.username || name || 'User') : (name || 'User');
                    setTimeout(function () { _injectAll(peerId, peerName); }, 280);
                    return result;
                };
                window[fnName]._vfP2Wrapped = true;
            });
        }

        /* ── Section change → messages ── */
        document.addEventListener('empyrean-section-change', function (ev) {
            if (!ev || !ev.detail || ev.detail.section !== 'messages') return;
            setTimeout(function () {
                _watchHeader();
                _wrapChatOpeners();
                _injectAll();
            }, 220);
        });

        _ready(function () {
            _watchHeader();
            _watchChatContainer();
            _wrapChatOpeners();
        });

        document.addEventListener('empyrean-init-done', function () {
            setTimeout(function () {
                _watchHeader();
                _wrapChatOpeners();
                _injectAll();
            }, 450);
        });

        console.log('[§P2] Messages — full composer bar (text/attach/voice note/send) + header call buttons.');
    })();


    /* ═══════════════════════════════════════════════════════════════════
       §P3  MARKETPLACE — contact button expands to show seller info
       Rules:
       • .vf-market-tabs  → always removed (unwanted §35 injection)
       • escrow cards     → only "Add to Cart" button; no contact btn
       • direct cards     → "Contact Seller" button expands a panel
                            showing name, phone, email, address + a
                            "Message Seller" shortcut into DMs.
                            Pulls from card data-attributes first,
                            then Firestore if attrs are missing.
       • Panel is toggle: tap again to collapse it.
    ═══════════════════════════════════════════════════════════════════ */
    (function patchMarketplaceContact() {

        /* ── CSS ── */
        _ready(function () {
            if (document.getElementById('_pv2_mkt_css')) return;
            var s = document.createElement('style');
            s.id = '_pv2_mkt_css';
            s.textContent = [
                /* Kill §35 tab bars everywhere */
                '.vf-market-tabs{ display:none!important; }',

                /* Escrow: hide contact btn, ensure cart btn shows */
                '.property-card[data-sales-type="escrow"] .contact-seller-btn,',
                '.property-card[data-salestype="escrow"]  .contact-seller-btn,',
                '.market-card[data-sales-type="escrow"]   .contact-seller-btn,',
                '.listing-card[data-sales-type="escrow"]  .contact-seller-btn{',
                '  display:none!important; }',

                '.property-card[data-sales-type="escrow"] .add-to-cart-btn,',
                '.property-card[data-salestype="escrow"]  .add-to-cart-btn,',
                '.market-card[data-sales-type="escrow"]   .add-to-cart-btn,',
                '.listing-card[data-sales-type="escrow"]  .add-to-cart-btn{',
                '  display:flex!important; }',

                /* Contact button base style */
                '.property-card .contact-seller-btn,',
                '.market-card   .contact-seller-btn,',
                '.listing-card  .contact-seller-btn{',
                '  width:100%!important;display:flex!important;',
                '  align-items:center!important;justify-content:center!important;',
                '  gap:8px!important;padding:10px 16px!important;',
                '  border-radius:12px!important;font-weight:700!important;',
                '  font-size:0.85rem!important;cursor:pointer!important;',
                '  transition:opacity 0.18s,background 0.18s!important; }',
                '.property-card .contact-seller-btn:active{ opacity:0.75!important; }',

                /* ── Contact info panel ── */
                '.vf-contact-panel{',
                '  margin-top:8px;',
                '  border-radius:12px;',
                '  background:rgba(10,14,39,0.03);',
                '  border:1px solid rgba(10,14,39,0.08);',
                '  overflow:hidden;',
                '  max-height:0;',
                '  transition:max-height 0.35s cubic-bezier(0.4,0,0.2,1), padding 0.3s;',
                '  padding:0 14px;',
                '}',
                '.vf-contact-panel.open{',
                '  max-height:320px;',
                '  padding:14px;',
                '}',
                '.vf-contact-panel-title{',
                '  font-weight:800;font-size:0.88rem;color:#0A0E27;',
                '  margin-bottom:10px;display:flex;align-items:center;gap:6px;',
                '}',
                '.vf-contact-panel p{',
                '  margin:0 0 7px;font-size:0.85rem;color:#374151;',
                '  display:flex;align-items:center;gap:8px;',
                '}',
                '.vf-contact-panel p i{ color:#1B2B8B;font-size:0.9rem;width:16px;text-align:center; }',
                '.vf-contact-panel a{ color:#1B2B8B;text-decoration:none;font-weight:600; }',
                '.vf-contact-panel a:active{ opacity:0.7; }',

                /* Message seller shortcut inside panel */
                '.vf-panel-msg-btn{',
                '  margin-top:10px;width:100%;padding:9px 0;',
                '  border-radius:10px;border:none;',
                '  background:#1B2B8B;color:#fff;',
                '  font-size:0.84rem;font-weight:700;cursor:pointer;',
                '  display:flex;align-items:center;justify-content:center;gap:7px;',
                '  transition:opacity 0.18s;-webkit-tap-highlight-color:transparent;',
                '}',
                '.vf-panel-msg-btn:active{ opacity:0.8; }',

                /* Loading spinner inside panel */
                '.vf-contact-loading{',
                '  color:#6B7280;font-size:0.83rem;',
                '  display:flex;align-items:center;gap:6px;',
                '}',
            ].join('\n');
            document.head.appendChild(s);
        });

        /* ── Ensure every direct-sale card has a wired contact button ── */
        function _wireCard(card) {
            if (card._vfContactWired) return;

            /* Always remove unwanted tab bars */
            card.querySelectorAll('.vf-market-tabs').forEach(function (el) { el.remove(); });
            card._vfTabsDone = true;

            var salesType = (card.dataset.salesType || card.dataset.salestype || '').toLowerCase();

            /* Escrow: just show cart, hide contact */
            if (salesType === 'escrow') {
                card.querySelectorAll('.contact-seller-btn,.expand-contact-btn').forEach(function (b) {
                    b.style.setProperty('display', 'none', 'important');
                });
                card.querySelectorAll('.add-to-cart-btn').forEach(function (b) {
                    b.style.removeProperty('display');
                });
                card._vfContactWired = true;
                return;
            }

            /* Direct-sale cards: find or create a "Contact Seller" button */
            var btn = card.querySelector('.contact-seller-btn,.expand-contact-btn,.vf-contact-btn');
            if (!btn) {
                /* If there's truly no button at all, inject one */
                btn = document.createElement('button');
                btn.className = 'contact-seller-btn';
                btn.innerHTML = '<i class="fas fa-address-card"></i> Contact Seller';
                /* Style it to match the app's palette */
                btn.style.cssText = 'background:linear-gradient(135deg,#1B2B8B,#0A0E27);color:#fff;border:none;';
                var footer = card.querySelector('.property-card-footer,.card-footer,.card-actions')
                          || card.querySelector('.property-body,.card-body');
                if (footer) footer.appendChild(btn);
                else card.appendChild(btn);
            }

            /* Ensure/create the contact info panel */
            var panel = card.querySelector('.vf-contact-panel,.direct-contact-info');
            if (!panel) {
                panel = document.createElement('div');
                panel.className = 'vf-contact-panel';
                btn.parentNode.insertBefore(panel, btn.nextSibling);
            } else {
                /* Adopt existing panel into our animated class */
                panel.classList.add('vf-contact-panel');
            }

            card._vfContactWired = true;

            /* ── Click handler: toggle expand / collapse ── */
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();

                var isOpen = panel.classList.contains('open');

                if (isOpen) {
                    /* Collapse */
                    panel.classList.remove('open');
                    btn.innerHTML = '<i class="fas fa-address-card"></i> Contact Seller';
                    return;
                }

                /* Expand */
                panel.classList.add('open');
                btn.innerHTML = '<i class="fas fa-chevron-up"></i> Hide Contact';

                /* If already populated, don't re-fetch */
                if (panel.dataset.populated === '1') return;
                panel.dataset.populated = '1';

                /* Read contact data from data-attributes */
                var cName  = card.dataset.contactName  || card.dataset.sellerName  || '';
                var cPhone = card.dataset.contactPhone  || card.dataset.phone       || '';
                var cEmail = card.dataset.contactEmail  || card.dataset.email       || '';
                var cAddr  = card.dataset.contactAddress|| card.dataset.address     || '';
                var sellerId   = card.dataset.sellerId  || card.dataset.userId      || '';
                var listingId  = card.dataset.id        || card.dataset.postId      || '';
                var sellerName = cName || (card.querySelector('h4,.property-name,.listing-title') || {}).textContent || 'Seller';

                /* Build the "Message Seller" button */
                function _msgBtn(sid, sname) {
                    if (!sid || _isGuest()) return '';
                    var u = _us();
                    if (u.id && sid === u.id) return ''; /* own listing */
                    return '<button class="vf-panel-msg-btn" data-seller-id="' + _esc(sid) + '" data-seller-name="' + _esc(sname) + '">'
                        + '<i class="fas fa-comment-dots"></i> Message Seller'
                        + '</button>';
                }

                /* Build full contact HTML */
                function _buildHTML(nm, ph, em, ad, sid) {
                    var html = '<div class="vf-contact-panel-title"><i class="fas fa-address-card" style="color:#00D4AA;"></i>Seller Contact</div>';
                    if (nm) html += '<p><i class="fas fa-user"></i>' + _esc(nm) + '</p>';
                    if (ph) html += '<p><i class="fas fa-phone"></i><a href="tel:' + _esc(ph) + '">' + _esc(ph) + '</a></p>';
                    if (em) html += '<p><i class="fas fa-envelope"></i><a href="mailto:' + _esc(em) + '">' + _esc(em) + '</a></p>';
                    if (ad) html += '<p><i class="fas fa-map-marker-alt"></i>' + _esc(ad) + '</p>';
                    if (!nm && !ph && !em && !ad) {
                        html += '<p style="color:#6B7280;font-size:0.82rem;"><i class="fas fa-info-circle"></i>Message this seller directly.</p>';
                    }
                    html += _msgBtn(sid, nm || sellerName);
                    return html;
                }

                /* If we already have data from attributes, render immediately */
                if (cName || cPhone || cEmail || cAddr) {
                    panel.innerHTML = _buildHTML(cName, cPhone, cEmail, cAddr, sellerId);
                    _wireMsgBtn(panel);
                    return;
                }

                /* No attributes — try Firestore */
                if (_fbOk() && listingId) {
                    panel.innerHTML = '<div class="vf-contact-loading"><i class="fas fa-spinner fa-spin"></i>Loading contact info…</div>'
                        + _msgBtn(sellerId, sellerName);
                    _wireMsgBtn(panel);
                    try {
                        window.fbDb.collection('marketplace_listings').doc(listingId).get()
                            .then(function (doc) {
                                if (!doc.exists) {
                                    panel.innerHTML = _buildHTML('', '', '', '', sellerId);
                                    _wireMsgBtn(panel);
                                    return;
                                }
                                var d = doc.data();
                                panel.innerHTML = _buildHTML(
                                    d.contactName   || d.sellerName   || sellerName,
                                    d.contactPhone  || d.phone        || '',
                                    d.contactEmail  || d.email        || '',
                                    d.address       || '',
                                    sellerId
                                );
                                _wireMsgBtn(panel);
                            })
                            .catch(function () {
                                panel.innerHTML = _buildHTML('', '', '', '', sellerId);
                                _wireMsgBtn(panel);
                            });
                    } catch (ex) {
                        panel.innerHTML = _buildHTML('', '', '', '', sellerId);
                        _wireMsgBtn(panel);
                    }
                    return;
                }

                /* No Firestore either — just show message-seller shortcut */
                panel.innerHTML = _buildHTML('', '', '', '', sellerId);
                _wireMsgBtn(panel);
            });
        }

        /* Wire the "Message Seller" button inside an expanded panel */
        function _wireMsgBtn(panel) {
            panel.querySelectorAll('.vf-panel-msg-btn').forEach(function (mb) {
                if (mb._vfWired) return;
                mb._vfWired = true;
                mb.addEventListener('click', function (e) {
                    e.stopPropagation();
                    if (_isGuest()) { if (typeof window.openAuthModal === 'function') window.openAuthModal('login'); return; }
                    var sid   = mb.dataset.sellerId   || '';
                    var sname = mb.dataset.sellerName || 'Seller';
                    if (typeof window.openChatWith === 'function')        window.openChatWith(sid, sname, '');
                    else if (typeof window.openChat === 'function')       window.openChat(sid);
                    else if (typeof window._openChatWithUser === 'function') window._openChatWithUser({ id: sid, fullName: sname });
                    else {
                        if (typeof window.navigateTo === 'function') window.navigateTo('messages');
                        _notify('Find ' + sname + ' in Messages to chat.', 'info');
                    }
                });
            });
        }

        /* ── Sweep all marketplace cards ── */
        function _wireAll() {
            document.querySelectorAll('.property-card,.market-card,.listing-card').forEach(_wireCard);
        }

        /* MutationObserver: wire cards as they enter DOM */
        new MutationObserver(function (muts) {
            muts.forEach(function (m) {
                m.addedNodes.forEach(function (n) {
                    if (!n.querySelectorAll) return;
                    n.querySelectorAll('.property-card,.market-card,.listing-card').forEach(function (c) {
                        setTimeout(function () { _wireCard(c); }, 80);
                    });
                    if (n.classList && (
                        n.classList.contains('property-card') ||
                        n.classList.contains('market-card')  ||
                        n.classList.contains('listing-card')
                    )) { setTimeout(function () { _wireCard(n); }, 80); }
                });
            });
        }).observe(document.body, { childList: true, subtree: true });

        _ready(function () {
            _wireAll();
            setTimeout(_wireAll, 600);
            setTimeout(_wireAll, 1500);
            setTimeout(_wireAll, 3000);
        });
        document.addEventListener('empyrean-init-done', function () {
            setTimeout(_wireAll, 500);
            setTimeout(_wireAll, 1200);
        });
        document.addEventListener('empyrean-section-change', function (ev) {
            if (ev && ev.detail && ev.detail.section === 'marketplace') {
                setTimeout(_wireAll, 200);
                setTimeout(_wireAll, 800);
            }
        });

        console.log('[§P3] Marketplace — contact button expands seller info panel; escrow = cart only.');
    })();


    /* ═══════════════════════════════════════════════════════════════════
       §P4  QUICK-POST FAB — hide on every section except dashboard/feed
    ═══════════════════════════════════════════════════════════════════ */
    (function patchQuickPostFab() {
        function _updateFab(sectionId) {
            var fab = document.getElementById('quick-post-fab');
            if (!fab) return;
            /* Never show while thread is open */
            if (document.body.classList.contains('vf-thread-open')) {
                fab.style.setProperty('display','none','important');
                return;
            }
            var isDash = (sectionId === 'dashboard' || sectionId === 'feed');
            if (!sectionId) {
                var active = document.querySelector('.content-section.active');
                isDash = !active || active.id === 'dashboard' || active.id === 'feed';
            }
            if (isDash && !_isGuest()) {
                fab.style.removeProperty('display');
                if (getComputedStyle(fab).display === 'none') fab.style.display = 'flex';
            } else {
                fab.style.setProperty('display','none','important');
            }
        }
        document.addEventListener('empyrean-section-change', function (ev) {
            _updateFab((ev && ev.detail && ev.detail.section) || '');
        });
        _ready(function () {
            var orig = window.navigateTo;
            if (typeof orig === 'function' && !orig._p4Wrapped) {
                window.navigateTo = function (id) {
                    var r = orig.apply(this, arguments);
                    setTimeout(function () { _updateFab(id || ''); }, 150);
                    return r;
                };
                window.navigateTo._p4Wrapped = true;
            }
            setTimeout(function () { _updateFab(''); }, 600);
        });
        document.addEventListener('empyrean-init-done', function () {
            setTimeout(function () { _updateFab(''); }, 700);
        });
        console.log('[§P4] Quick-post FAB — dashboard-only visibility.');
    })();


})();