// ====================================================================
// MODULE: app-guide.js (Standalone Interactive Spotlight Loan Tutorial)
// ====================================================================

(function initAppGuideModule() {
    if (window._appGuideInitialized) return;
    window._appGuideInitialized = true;

    const GUIDE_PAGES = ['home-page', 'apply-page', 'nid-verify-page', 'deposit-page', 'payment-details-page'];

    const state = {
        active: false,
        currentPage: '',
        stepIndex: 0,
        steps: [],
        trackTimer: null,
        lastTargetEl: null
    };

    function getJsonMap(key) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return {};
            const parsed = JSON.parse(raw);
            return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function setJsonMapFlag(key, pageId) {
        if (!pageId) return;
        const map = getJsonMap(key);
        map[pageId] = true;
        try { localStorage.setItem(key, JSON.stringify(map)); } catch (e) {}
    }

    window.isAppGuidePermanentEnabled = function () {
        return localStorage.getItem('app_guide_enabled') !== 'false';
    };

    window.syncSidebarGuideToggleUI = function () {
        const chk = document.getElementById('sidebar_guide_toggle');
        if (chk) chk.checked = window.isAppGuidePermanentEnabled();
    };

    window.toggleAppGuidePermanent = function (isOn) {
        const enable = !!isOn;
        localStorage.setItem('app_guide_enabled', enable ? 'true' : 'false');
        if (!enable) {
            window.stopAppGuide(false);
        } else {
            localStorage.removeItem('app_guide_dismissed');
            localStorage.removeItem('app_guide_completed');
            localStorage.removeItem('app_guide_dismissed_pages');
            localStorage.removeItem('app_guide_completed_pages');
        }
        window.syncSidebarGuideToggleUI();
        updateResumeButtonVisibility();
    };

    window.dismissGuideButtonForCurrentPage = function (e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        const activeEl = document.querySelector('.page.active');
        const page = activeEl ? activeEl.id : (state.currentPage || localStorage.getItem('active_app_page') || '');
        if (page) setJsonMapFlag('app_guide_dismissed_pages', page);
        updateResumeButtonVisibility();
    };

    function injectGuideAssets() {
        if (!document.getElementById('app-guide-styles')) {
            const st = document.createElement('style');
            st.id = 'app-guide-styles';
            st.textContent = `
                .ag-shade {
                    position: fixed;
                    z-index: 9980;
                    background: rgba(8, 15, 28, 0.72);
                    backdrop-filter: blur(3.5px);
                    -webkit-backdrop-filter: blur(3.5px);
                    transition: all 0.22s ease;
                    pointer-events: auto;
                    display: none;
                }
                .ag-ring {
                    position: fixed;
                    z-index: 9982;
                    border: 3px solid #00e66b;
                    border-radius: 16px;
                    box-shadow: 0 0 0 4px rgba(0, 230, 107, 0.28), 0 0 24px rgba(0, 230, 107, 0.55);
                    pointer-events: none;
                    transition: all 0.22s ease;
                    display: none;
                    animation: agPulseRing 1.3s ease-in-out infinite;
                }
                @keyframes agPulseRing {
                    0%, 100% { box-shadow: 0 0 0 3px rgba(0, 230, 107, 0.28), 0 0 18px rgba(0, 230, 107, 0.45); }
                    50% { box-shadow: 0 0 0 7px rgba(0, 230, 107, 0.45), 0 0 30px rgba(0, 230, 107, 0.85); }
                }
                .ag-tooltip {
                    position: fixed;
                    z-index: 9985;
                    width: min(320px, calc(100vw - 24px));
                    background: #ffffff;
                    color: #0f172a;
                    border: 2px solid #1e6036;
                    border-radius: 18px;
                    padding: 14px;
                    box-shadow: 0 16px 38px rgba(0, 0, 0, 0.35);
                    display: none;
                    transition: top 0.22s ease, left 0.22s ease;
                }
                body.dark-mode .ag-tooltip {
                    background: #161e2e !important;
                    color: #f8fafc !important;
                    border-color: #34d399 !important;
                }
                .ag-resume-bar {
                    width: 100%;
                    display: none;
                    justify-content: flex-end;
                    padding: 6px 14px 0;
                    box-sizing: border-box;
                }
                .ag-resume-wrap {
                    background: linear-gradient(135deg, #f59e0b, #d97706);
                    color: #ffffff;
                    border: 1.5px solid #ffffff;
                    border-radius: 9999px;
                    padding: 4px 6px 4px 11px;
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    box-shadow: 0 4px 12px rgba(217, 119, 6, 0.32);
                }
                .ag-resume-main {
                    background: transparent;
                    border: none;
                    color: #ffffff;
                    font-size: 11px;
                    font-weight: 900;
                    display: inline-flex;
                    align-items: center;
                    gap: 4px;
                    cursor: pointer;
                    padding: 1px 0;
                }
                .ag-resume-close {
                    width: 18px;
                    height: 18px;
                    border-radius: 9999px;
                    background: rgba(0, 0, 0, 0.26);
                    color: #ffffff;
                    border: none;
                    font-size: 11px;
                    font-weight: 900;
                    line-height: 1;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    flex-shrink: 0;
                }
                .ag-resume-close:hover { background: #dc2626; }
            `;
            document.head.appendChild(st);
        }

        if (!document.getElementById('ag-overlay-root')) {
            const root = document.createElement('div');
            root.id = 'ag-overlay-root';
            root.innerHTML = `
                <div id="ag-shade-top" class="ag-shade"></div>
                <div id="ag-shade-bottom" class="ag-shade"></div>
                <div id="ag-shade-left" class="ag-shade"></div>
                <div id="ag-shade-right" class="ag-shade"></div>
                <div id="ag-ring" class="ag-ring"></div>
                <div id="ag-tooltip" class="ag-tooltip">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
                        <span id="ag-step-pill" style="font-size:10px; font-weight:900; background:#eef7f2; color:#1e6036; border:1px solid #a7d7bc; padding:2px 8px; border-radius:9999px;">ধাপ ১</span>
                        <button type="button" onclick="stopAppGuide(true)" style="width:26px; height:26px; border-radius:9999px; background:#fee2e2; color:#dc2626; font-weight:900; font-size:14px; display:flex; align-items:center; justify-content:center; border:none; cursor:pointer;" title="টিউটোরিয়াল বন্ধ করুন">✕</button>
                    </div>
                    <h4 id="ag-title" style="font-size:14px; font-weight:900; margin:0 0 4px; line-height:1.3;"></h4>
                    <p id="ag-desc" style="font-size:12px; font-weight:700; opacity:0.86; margin:0 0 11px; line-height:1.5;"></p>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                        <button type="button" onclick="stopAppGuide(true)" style="font-size:11px; font-weight:800; color:#64748b; background:transparent; border:none; cursor:pointer; padding:4px 2px;">স্কিপ করুন</button>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <button type="button" id="ag-prev-btn" onclick="prevGuideStep()" style="font-size:11px; font-weight:800; background:#eef4f8; color:#123c69; border:1px solid #b8c9d4; padding:6px 10px; border-radius:10px; cursor:pointer;">আগের</button>
                            <button type="button" id="ag-next-btn" onclick="nextGuideStep()" style="font-size:11px; font-weight:900; background:#1e6036; color:#ffffff; border:none; padding:6px 13px; border-radius:10px; cursor:pointer; box-shadow:0 3px 10px rgba(30,96,54,0.3);">পরবর্তী →</button>
                        </div>
                    </div>
                </div>
                <div id="ag-resume-bar" class="ag-resume-bar">
                    <div id="ag-resume-wrap" class="ag-resume-wrap">
                        <button type="button" onclick="startAppGuide(true)" class="ag-resume-main">
                            <i class="bx bx-help-circle" style="font-size:14px;"></i>
                            <span>টিউটোরিয়াল চালু করুন</span>
                        </button>
                        <button type="button" onclick="dismissGuideButtonForCurrentPage(event)" class="ag-resume-close" title="এই পেজ থেকে সরান">✕</button>
                    </div>
                </div>
            `;
            document.body.appendChild(root);

            ['ag-shade-top', 'ag-shade-bottom', 'ag-shade-left', 'ag-shade-right'].forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.addEventListener('click', () => {
                        if (state.lastTargetEl) {
                            state.lastTargetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
                        }
                    });
                }
            });
        }
    }

    function getUserHasAnyLoan() {
        try {
            if (typeof currentUser !== 'object' || (!currentUser.phone && !currentUser.userId)) return false;
            const loans = JSON.parse(localStorage.getItem('admin_loans') || '[]');
            return loans.some(l => l && !(l.isAutoDraft || l.status === 'অসম্পূর্ণ') && (!l.type || l.type === 'LOAN') && (
                (currentUser.phone && (l.phone === currentUser.phone || l.userPhone === currentUser.phone)) ||
                (currentUser.userId && l.userId === currentUser.userId)
            ));
        } catch (e) {
            return false;
        }
    }

    function buildStepsForPage(pageId) {
        if (pageId === 'home-page') {
            return [
                {
                    id: 'home-bank',
                    pill: 'শুরু করুন • ধাপ ১',
                    title: 'পছন্দের ব্যাংক বা মাধ্যম সিলেক্ট করুন',
                    desc: 'উপরে থাকা বিকাশ, নগদ, রকেট এবং নিচের সবগুলো ব্যাংক উপর-নিচে স্ক্রল করে দেখে আপনার পছন্দের যেকোনো ব্যাংক/মাধ্যমে চাপ দিন।',
                    getTarget: () => document.getElementById('home_partner_banks_container')
                }
            ];
        }

        if (pageId === 'apply-page') {
            const list = [
                {
                    id: 'apply-type',
                    pill: 'আবেদন • ধাপ ১',
                    title: 'লোনের ধরন ও কারণ বাছুন',
                    desc: 'উপর-নিচে স্ক্রল করে আপনার কী ধরনের লোন প্রয়োজন (ব্যক্তিগত, ব্যবসা, গৃহ, কৃষি ইত্যাদি) তা এখান থেকে সিলেক্ট করুন।',
                    getTarget: () => document.getElementById('apply_loan_types_container')
                }
            ];

            const bankSec = document.getElementById('apply_bank_selector_section');
            if (bankSec && !bankSec.classList.contains('hidden')) {
                list.push({
                    id: 'apply-bank',
                    pill: 'আবেদন • ধাপ ২',
                    title: 'ব্যাংক বা মাধ্যম বাছুন',
                    desc: 'কোন ব্যাংক অথবা বিকাশ, নগদ, রকেট মাধ্যমে লোন নিতে চান তা এখান থেকে সিলেক্ট করুন।',
                    getTarget: () => document.getElementById('apply_banks_container') || bankSec
                });
            }

            list.push({
                id: 'apply-amount',
                pill: (bankSec && !bankSec.classList.contains('hidden')) ? 'আবেদন • ধাপ ৩' : 'আবেদন • ধাপ ২',
                title: 'কত টাকা ও কত দিনের লোন চান?',
                desc: 'এই হাইলাইট করা বক্সের বাম ঘর থেকে কত টাকা লোন নিতে চান এবং ডান ঘর থেকে কত মাস/দিনের মেয়াদ চান তা সিলেক্ট করুন।',
                getTarget: () => document.getElementById('apply_amount_duration_box') || document.getElementById('loan_amount')
            });

            const chk = document.getElementById('apply_confirm_check');
            if (chk && !chk.checked) {
                list.push({
                    id: 'apply-check',
                    pill: 'আবেদন • নিশ্চয়তা',
                    title: 'নিশ্চয়তা বক্সে টিক দিন',
                    desc: 'উপরের তথ্য সঠিক তা নিশ্চিত করতে এই বক্সটির ভেতর চাপ দিয়ে টিক চিহ্ন দিন।',
                    getTarget: () => chk.closest('label')
                });
            }
            list.push({
                id: 'apply-next',
                pill: 'আবেদন • শেষ ধাপ',
                title: 'পরবর্তী ধাপে এগিয়ে যান',
                desc: 'সবকিছু ঠিক থাকলে সবুজ রঙের "পরবর্তী ধাপে যান" বাটনে চাপ দিন।',
                getTarget: () => document.querySelector('#apply-page button[type="submit"]')
            });
            return list;
        }

        if (pageId === 'nid-verify-page') {
            const docs = window._sessionUploadedDocs || {};
            const list = [];
            if (!docs.nidFront) {
                list.push({
                    id: 'nid-front',
                    pill: 'নথিপত্র • ধাপ ১',
                    title: 'NID সামনের ছবি আপলোড করুন',
                    desc: 'এখানে চাপ দিয়ে আপনার জাতীয় পরিচয়পত্রের (NID) সামনের অংশের পরিষ্কার ছবি আপলোড করুন।',
                    getTarget: () => document.getElementById('nid_front') ? document.getElementById('nid_front').closest('label') : null
                });
            }
            if (!docs.nidBack) {
                list.push({
                    id: 'nid-back',
                    pill: 'নথিপত্র • ধাপ ২',
                    title: 'NID পেছনের ছবি আপলোড করুন',
                    desc: 'এবার এখানে চাপ দিয়ে আপনার জাতীয় পরিচয়পত্রের (NID) পেছনের অংশের ছবি আপলোড করুন।',
                    getTarget: () => document.getElementById('nid_back') ? document.getElementById('nid_back').closest('label') : null
                });
            }
            if (!docs.selfie) {
                list.push({
                    id: 'nid-selfie',
                    pill: 'নথিপত্র • ধাপ ৩',
                    title: 'আপনার সদ্য তোলা ছবি (Selfie) দিন',
                    desc: 'এখানে চাপ দিয়ে আবেদনকারীর নিজের মুখমণ্ডলের একটি স্পষ্ট ছবি আপলোড করুন।',
                    getTarget: () => document.getElementById('applicant_selfie') ? document.getElementById('applicant_selfie').closest('label') : null
                });
            }
            list.push({
                id: 'nid-next',
                pill: 'নথিপত্র • শেষ ধাপ',
                title: 'পরবর্তী ধাপে যান',
                desc: '৩টি ছবি আপলোড সম্পন্ন হলে এবার "পরবর্তী ধাপে যান" বাটনে চাপ দিন।',
                getTarget: () => document.getElementById('summary_next_btn')
            });
            return list;
        }

        if (pageId === 'deposit-page') {
            return [
                {
                    id: 'dep-gateway',
                    pill: 'পেমেন্ট মাধ্যম • ধাপ ১',
                    title: 'পেমেন্ট মাধ্যম বাছুন',
                    desc: 'বিকাশ, নগদ অথবা রকেট—আপনি যে মাধ্যম ব্যবহার করে টাকা পাঠাবেন সেটিতে চাপ দিন।',
                    getTarget: () => document.querySelector('#deposit-page .grid.grid-cols-3')
                },
                {
                    id: 'dep-next',
                    pill: 'পেমেন্ট মাধ্যম • ধাপ ২',
                    title: 'পেমেন্ট পেজে এগিয়ে যান',
                    desc: 'মাধ্যম বাছাই হয়ে গেলে নিচের "পেমেন্ট নিশ্চিত করুন" বাটনে চাপ দিন।',
                    getTarget: () => document.querySelector('#deposit-page button[onclick="goToPaymentDetailsPage()"]')
                }
            ];
        }

        if (pageId === 'payment-details-page') {
            const list = [
                {
                    id: 'pay-copy',
                    pill: 'টাকা পাঠানো • ধাপ ১',
                    title: 'নম্বর কপি করুন ও টাকা পাঠান',
                    desc: 'প্রথমে "কপি করুন" বাটনে চেপে নম্বরটি কপি করুন এবং আপনার বিকাশ/নগদ/রকেট অ্যাপ থেকে নির্ধারিত টাকা পাঠিয়ে দিন।',
                    getTarget: () => document.querySelector('#payment-details-page .bg-gradient-to-br')
                }
            ];

            const ssInput = document.getElementById('pay_screenshot');
            if (ssInput) {
                const ssWrap = ssInput.closest('label') || ssInput.parentElement;
                list.push({
                    id: 'pay-ss',
                    pill: 'প্রমাণ • ধাপ ২',
                    title: 'পেমেন্ট স্ক্রিনশট আপলোড করুন',
                    desc: 'টাকা পাঠানোর পর সফল মেসেজের স্ক্রিনশট তুলে এই ঘরে আপলোড করুন।',
                    getTarget: () => ssWrap
                });
            }

            const trxEl = document.getElementById('trx_id');
            if (!trxEl || !trxEl.value.trim()) {
                list.push({
                    id: 'pay-trx',
                    pill: 'টাকা পাঠানো • ধাপ ২',
                    title: 'ট্রানজেকশন আইডি (TrxID) লিখুন',
                    desc: 'টাকা পাঠানোর পর মেসেজে আসা TrxID কোডটি এখানে লিখুন অথবা "পেস্ট" বাটনে চেপে বসিয়ে দিন।',
                    getTarget: () => trxEl ? trxEl.closest('.grid') : null
                });
            }

            list.push({
                id: 'pay-submit',
                pill: 'চূড়ান্ত ধাপ',
                title: 'আবেদন জমা দিন',
                desc: 'সব তথ্য বসানো হয়ে গেলে এবার "পেমেন্ট নিশ্চিত করুন" বাটনে চাপ দিলেই আপনার আবেদন সফলভাবে জমা হয়ে যাবে!',
                getTarget: () => document.getElementById('pay_submit_btn')
            });
            return list;
        }

        return [];
    }

    function positionSpotlight() {
        if (!state.active) return;
        const step = state.steps[state.stepIndex];
        if (!step) return;
        const target = step.getTarget ? step.getTarget() : null;
        if (!target) return;

        const r = target.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;

        state.lastTargetEl = target;
        const pad = 6;
        const top = Math.max(0, r.top - pad);
        const left = Math.max(0, r.left - pad);
        const right = Math.min(window.innerWidth, r.right + pad);
        const bottom = Math.min(window.innerHeight, r.bottom + pad);
        const w = Math.max(0, right - left);
        const h = Math.max(0, bottom - top);

        const sTop = document.getElementById('ag-shade-top');
        const sBot = document.getElementById('ag-shade-bottom');
        const sLeft = document.getElementById('ag-shade-left');
        const sRight = document.getElementById('ag-shade-right');
        const ring = document.getElementById('ag-ring');
        const tip = document.getElementById('ag-tooltip');

        if (sTop) { sTop.style.display = 'block'; sTop.style.top = '0px'; sTop.style.left = '0px'; sTop.style.width = '100vw'; sTop.style.height = top + 'px'; }
        if (sBot) { sBot.style.display = 'block'; sBot.style.top = bottom + 'px'; sBot.style.left = '0px'; sBot.style.width = '100vw'; sBot.style.height = Math.max(0, window.innerHeight - bottom) + 'px'; }
        if (sLeft) { sLeft.style.display = 'block'; sLeft.style.top = top + 'px'; sLeft.style.left = '0px'; sLeft.style.width = left + 'px'; sLeft.style.height = h + 'px'; }
        if (sRight) { sRight.style.display = 'block'; sRight.style.top = top + 'px'; sRight.style.left = right + 'px'; sRight.style.width = Math.max(0, window.innerWidth - right) + 'px'; sRight.style.height = h + 'px'; }

        if (ring) {
            ring.style.display = 'block';
            ring.style.top = top + 'px';
            ring.style.left = left + 'px';
            ring.style.width = w + 'px';
            ring.style.height = h + 'px';
        }

        if (tip) {
            tip.style.display = 'block';
            const tipRect = tip.getBoundingClientRect();
            const tipW = tipRect.width || Math.min(320, window.innerWidth - 24);
            const tipH = tipRect.height || 155;

            let tipLeft = (left + w / 2) - (tipW / 2);
            tipLeft = Math.max(12, Math.min(window.innerWidth - tipW - 12, tipLeft));

            let tipTop = bottom + 12;
            if (tipTop + tipH > window.innerHeight - 12) {
                tipTop = top - tipH - 12;
            }
            if (tipTop < 12) {
                tipTop = Math.max(12, window.innerHeight - tipH - 16);
            }

            tip.style.left = tipLeft + 'px';
            tip.style.top = tipTop + 'px';
        }
    }

    function renderCurrentGuideStep() {
        if (!state.active) return;
        const step = state.steps[state.stepIndex];
        if (!step) return stopAppGuide(false);

        const target = step.getTarget ? step.getTarget() : null;
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }

        const pillEl = document.getElementById('ag-step-pill');
        const titleEl = document.getElementById('ag-title');
        const descEl = document.getElementById('ag-desc');
        const prevBtn = document.getElementById('ag-prev-btn');
        const nextBtn = document.getElementById('ag-next-btn');

        if (pillEl) pillEl.innerText = step.pill || 'গাইড';
        if (titleEl) titleEl.innerText = step.title || '';
        if (descEl) descEl.innerText = step.desc || '';
        if (prevBtn) prevBtn.style.display = state.stepIndex > 0 ? 'inline-block' : 'none';
        if (nextBtn) nextBtn.innerText = (state.stepIndex >= state.steps.length - 1) ? 'বুঝেছি ✓' : 'পরবর্তী →';

        updateResumeButtonVisibility();
        setTimeout(positionSpotlight, 180);
        setTimeout(positionSpotlight, 420);
    }

    function mountResumeBarSafely(pageId) {
        const bar = document.getElementById('ag-resume-bar');
        if (!bar) return;
        if (pageId === 'home-page') {
            const slot = document.getElementById('home_guide_btn_slot');
            if (slot && bar.parentElement !== slot) {
                bar.style.padding = '4px 12px 0';
                slot.appendChild(bar);
                return;
            }
        }
        const pageEl = document.getElementById(pageId);
        const mainEl = pageEl ? pageEl.querySelector('main') : null;
        if (mainEl) {
            if (bar.parentElement !== mainEl || mainEl.firstElementChild !== bar) {
                bar.style.padding = '8px 14px 0';
                mainEl.insertBefore(bar, mainEl.firstChild);
            }
        }
    }

    function updateResumeButtonVisibility() {
        const bar = document.getElementById('ag-resume-bar');
        if (!bar) return;
        const loggedIn = (typeof isUserLoggedIn === 'function') ? isUserLoggedIn() : false;
        const page = state.currentPage || localStorage.getItem('active_app_page') || '';
        const permOn = window.isAppGuidePermanentEnabled();
        const dismissedPages = getJsonMap('app_guide_dismissed_pages');
        const completedPages = getJsonMap('app_guide_completed_pages');

        if (!loggedIn || !permOn || state.active || !GUIDE_PAGES.includes(page) || dismissedPages[page] || completedPages[page]) {
            bar.style.display = 'none';
            return;
        }
        mountResumeBarSafely(page);
        bar.style.display = 'flex';
    }

    window.startAppGuide = function (forceRestart = false) {
        if (!forceRestart && !window.isAppGuidePermanentEnabled()) return;
        injectGuideAssets();
        const activePageEl = document.querySelector('.page.active');
        const pageId = activePageEl ? activePageEl.id : (state.currentPage || localStorage.getItem('active_app_page') || 'home-page');
        if (!GUIDE_PAGES.includes(pageId)) return;

        const steps = buildStepsForPage(pageId);
        if (!steps || steps.length === 0) return;

        state.currentPage = pageId;
        state.steps = steps;
        state.stepIndex = 0;
        state.active = true;

        if (forceRestart) {
            localStorage.setItem('app_guide_enabled', 'true');
            localStorage.removeItem('app_guide_dismissed');
            window.syncSidebarGuideToggleUI();
        }

        if (state.trackTimer) clearInterval(state.trackTimer);
        state.trackTimer = setInterval(positionSpotlight, 220);

        renderCurrentGuideStep();
    };

    window.stopAppGuide = function (markDismissed = true) {
        state.active = false;
        state.lastTargetEl = null;
        if (state.trackTimer) { clearInterval(state.trackTimer); state.trackTimer = null; }
        ['ag-shade-top', 'ag-shade-bottom', 'ag-shade-left', 'ag-shade-right', 'ag-ring', 'ag-tooltip'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });
        if (markDismissed) {
            localStorage.setItem('app_guide_dismissed', 'true');
            if (state.currentPage) {
                setJsonMapFlag('app_guide_dismissed_pages', state.currentPage);
            }
            if (state.currentPage === 'payment-details-page') {
                localStorage.setItem('app_guide_enabled', 'false');
                localStorage.setItem('app_guide_completed', 'true');
                window.syncSidebarGuideToggleUI();
            }
        }
        updateResumeButtonVisibility();
    };

    window.nextGuideStep = function () {
        if (!state.active) return;
        if (state.stepIndex < state.steps.length - 1) {
            state.stepIndex++;
            renderCurrentGuideStep();
        } else {
            setJsonMapFlag('app_guide_completed_pages', state.currentPage);
            if (state.currentPage === 'payment-details-page') {
                localStorage.setItem('app_guide_enabled', 'false');
                localStorage.setItem('app_guide_completed', 'true');
                window.syncSidebarGuideToggleUI();
            }
            stopAppGuide(false);
        }
    };

    window.prevGuideStep = function () {
        if (!state.active || state.stepIndex <= 0) return;
        state.stepIndex--;
        renderCurrentGuideStep();
    };

    function waitAndStartHomeGuide(attemptsLeft = 18) {
        const nowActive = document.querySelector('.page.active');
        if (!nowActive || nowActive.id !== 'home-page' || state.active) return;
        const target = document.getElementById('home_partner_banks_container');
        if (target && target.children.length > 0 && target.getBoundingClientRect().width > 0) {
            startAppGuide(false);
        } else if (attemptsLeft > 0) {
            setTimeout(() => waitAndStartHomeGuide(attemptsLeft - 1), 150);
        }
    }

    window.onGuidePageEnter = function (pageId) {
        injectGuideAssets();
        const prevPage = state.currentPage;

        if (prevPage && prevPage !== pageId) {
            if (state.active) {
                setJsonMapFlag('app_guide_completed_pages', prevPage);
            }
            if (prevPage === 'payment-details-page') {
                localStorage.setItem('app_guide_enabled', 'false');
                localStorage.setItem('app_guide_completed', 'true');
                setJsonMapFlag('app_guide_completed_pages', 'payment-details-page');
                state.currentPage = pageId;
                window.syncSidebarGuideToggleUI();
                stopAppGuide(false);
                return;
            }
        }

        state.currentPage = pageId;
        window.syncSidebarGuideToggleUI();

        if (pageId === 'payment-success-page') {
            localStorage.setItem('app_guide_completed', 'true');
            localStorage.setItem('app_guide_enabled', 'false');
            setJsonMapFlag('app_guide_completed_pages', 'payment-details-page');
            window.syncSidebarGuideToggleUI();
            stopAppGuide(false);
            return;
        }

        if (!window.isAppGuidePermanentEnabled() || !GUIDE_PAGES.includes(pageId)) {
            if (state.active) stopAppGuide(false);
            updateResumeButtonVisibility();
            return;
        }

        const completedPages = getJsonMap('app_guide_completed_pages');
        const dismissedPages = getJsonMap('app_guide_dismissed_pages');

        if (state.active) {
            if (completedPages[pageId] || dismissedPages[pageId]) {
                stopAppGuide(false);
                updateResumeButtonVisibility();
                return;
            }
            setTimeout(() => {
                state.steps = buildStepsForPage(pageId);
                state.stepIndex = 0;
                if (state.steps.length > 0) renderCurrentGuideStep();
                else stopAppGuide(false);
            }, 350);
            return;
        }

        updateResumeButtonVisibility();

        if (pageId === 'home-page') {
            const forceAuto = localStorage.getItem('app_guide_force_autostart') === 'true';
            if (forceAuto) {
                localStorage.removeItem('app_guide_force_autostart');
                setTimeout(() => waitAndStartHomeGuide(22), 250);
                return;
            }
            const dismissed = localStorage.getItem('app_guide_dismissed') === 'true';
            const completed = localStorage.getItem('app_guide_completed') === 'true';
            if (!dismissed && !completed && !completedPages['home-page'] && !dismissedPages['home-page'] && !getUserHasAnyLoan()) {
                setTimeout(() => waitAndStartHomeGuide(20), 500);
            }
        }
    };

    document.addEventListener('change', (e) => {
        if (!state.active || !e.target) return;
        const id = e.target.id;
        if (id === 'apply_confirm_check' && e.target.checked) {
            setTimeout(() => {
                state.steps = buildStepsForPage('apply-page');
                state.stepIndex = Math.max(0, state.steps.length - 1);
                renderCurrentGuideStep();
            }, 250);
        }
        if (id === 'nid_front' || id === 'nid_back' || id === 'applicant_selfie') {
            setTimeout(() => {
                if (!state.active) return;
                state.steps = buildStepsForPage('nid-verify-page');
                state.stepIndex = 0;
                renderCurrentGuideStep();
            }, 1700);
        }
        if (e.target.name === 'gateway') {
            setTimeout(() => {
                if (!state.active) return;
                state.stepIndex = 1;
                renderCurrentGuideStep();
            }, 250);
        }
    });

    document.addEventListener('input', (e) => {
        if (!state.active || !e.target) return;
        if (e.target.id === 'trx_id' && e.target.value.trim().length >= 6) {
            const cur = state.steps[state.stepIndex];
            if (cur && cur.id === 'pay-trx') {
                setTimeout(() => {
                    if (state.active) nextGuideStep();
                }, 400);
            }
        }
    });

    window.addEventListener('resize', positionSpotlight);
    window.addEventListener('scroll', positionSpotlight, true);

    injectGuideAssets();
    const curActive = document.querySelector('.page.active');
    if (curActive) window.onGuidePageEnter(curActive.id);
})();