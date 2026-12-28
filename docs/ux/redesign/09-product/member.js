let authMode = 'login',
  channel = 'email',
  message = '',
  returnPage = 'shelf';
const identityLabel = () => (channel === 'email' ? '邮箱地址' : '中国大陆手机号');
function field(name, label, type = 'password', attrs = '') {
  return `<label class="field">${label}<input id="auth-${name}" type="${type}" autocomplete="off" required ${attrs}></label>`;
}
function auth() {
  const mode = authMode;
  const title = {
    login: '欢迎回来',
    register: '创建账号',
    forgot: '找回密码',
    proof: '验证身份',
    reset: '设置新密码',
    change: '修改密码',
    contact: '验证邮箱',
  }[mode];
  const identify = ['login', 'register', 'forgot'].includes(mode);
  const set = ['register', 'reset', 'change'].includes(mode);
  const code = ['proof', 'contact'].includes(mode);
  const primary = {
    login: '登录',
    register: '注册',
    forgot: '获取验证码',
    proof: '验证并继续',
    reset: '更新密码',
    change: '更新并重新登录',
    contact: '验证',
  }[mode];
  const back = ['contact', 'change'].includes(mode)
    ? btn('go', '返回账户', 'quiet', 'account')
    : btn(
        'auth',
        mode === 'login' ? '创建账号' : '返回登录',
        'quiet',
        mode === 'login' ? 'register' : 'login',
      );
  return `<div class="auth-head between"><div class="logo">${icon('BookOpen')}Readict</div>${scenarioButton()}</div>
 <section class="identity"><aside>${inkBranch}<div lang="en">The Secret Garden</div><small>Frances Hodgson Burnett</small></aside>
 <form id="identity-form" autocomplete="off"><h1>${title}</h1>
 <small>仅供演示，请使用虚构资料。不会提交或保存密码。</small>
 ${message ? `<p role="status" class="form-message">${message}</p>` : ''}
 ${identify ? `<div class="row mode">${chip('邮箱', 'channel', 'email', channel === 'email')}${chip('手机号', 'channel', 'phone', channel === 'phone')}</div>${field('identity', identityLabel(), channel === 'email' ? 'email' : 'tel', channel === 'email' ? 'placeholder="reader@example.test"' : 'placeholder="+86  11 位手机号"')}` : ''}
 ${mode === 'change' ? field('old', '当前密码') : ''}
 ${mode === 'login' || set ? field('pass', set && mode !== 'register' ? '新密码' : '密码') : ''}
 ${set ? '<small>至少 8 位，包含英文字母与数字</small>' + field('repeat', '确认密码') : ''}
 ${code ? field('proof', '六位验证码', 'text', 'inputmode="numeric" maxlength="6"') + '<small>本地演示码为 246810，没有发送短信或邮件。</small>' : ''}
 <p id="form-error" role="alert"></p><button class="primary" type="submit">${primary}</button>
 <div class="between">${back}${mode === 'login' ? btn('auth', '忘记密码', 'quiet', 'forgot') : code ? btn('resend', '重新获取', 'quiet') : ''}</div></form></section>`;
}
function authStep(mode, note = '') {
  authMode = mode;
  message = note;
  go('auth', view === 'auth');
}
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'identity-form') return;
  e.preventDefault();
  const input = (id) => $('#auth-' + id)?.value || '';
  const err = (t) => ($('#form-error').textContent = t);
  const mode = authMode;
  if (fault === 'login') {
    fault = '';
    return err('登录失败，请检查账号和密码后重试。');
  }
  if (
    channel === 'phone' &&
    input('identity') &&
    !/^(\+86)?1[3-9]\d{9}$/.test(input('identity').replaceAll(' ', ''))
  )
    return err('请输入正确的 11 位中国大陆手机号。');
  if (['proof', 'contact'].includes(mode) && input('proof') !== '246810')
    return err('验证码不正确，请输入演示码。');
  if (['register', 'change', 'reset'].includes(mode)) {
    if (!/^(?=.*[a-zA-Z])(?=.*\d).{8,}$/.test(input('pass')))
      return err('密码至少 8 位，包含英文字母与数字。');
    if (input('pass') !== input('repeat')) return err('两次输入的密码不一致。');
  }
  if (mode === 'login') return go(returnPage, true);
  if (mode === 'forgot') return authStep('proof');
  if (mode === 'proof') return authStep('reset');
  if (mode === 'contact') {
    state.verified = true;
    go('account', true);
    toast('模拟验证完成');
    return;
  }
  authStep('login', mode === 'register' ? '注册完成，请使用演示资料登录。' : '密码已更新，请重新登录。');
});
function account() {
  return `<section class="member"><div class="pagehead between"><h1>个人账户</h1>${btn('logout', '退出登录', 'quiet')}</div>
 <div class="identity-line">${icon('user', 28)}<div><strong>reader@example.test</strong><small>演示账号</small></div></div>
 <h2>账户与安全</h2>
 <div class="option"><span>邮箱<small>reader@example.test</small></span>${state.verified ? '已模拟验证' : btn('auth', '验证邮箱', 'outline', 'contact')}</div>
 <div class="option"><span>手机号</span><small>尚未绑定</small></div>
 <div class="option"><span>登录密码</span>${btn('auth', '修改密码' + icon('ChevronRight', 16), 'quiet', 'change')}</div>
 <h2>阅读与学习</h2>
 ${fault === 'conflict' ? conflict() : ''}
 <div class="option"><span>阅读排版<small>${state.prefs.font} · ${state.prefs.size} px · ${state.prefs.leading} 倍行高</small></span>${btn('typeSettings', '调整排版' + icon('ChevronRight', 16), 'quiet')}</div>
 <div class="option"><span>首选发音<small>试读音频为固定样本</small></span><div class="row">${chip('美式', 'accent', 'en-US', state.accent === 'en-US')}${chip('英式', 'accent', 'en-GB', state.accent === 'en-GB')}</div></div>
 <label class="option">进入新题时自动发音<input id="auto" type="checkbox" ${state.auto ? 'checked' : ''}></label>
 <small>本页仅模拟账户操作，偏好与进度在当前页面生效。</small></section>`;
}
function conflict() {
  return `<section class="error-note" role="alert">另一台设备已改为 18 px、清白背景。当前排版尚未同步。<div class="row">${btn('resolve', '采用另一台的设置', 'outline', 'remote')}${btn('resolve', '保留当前设置', 'primary', 'local')}</div></section>`;
}
const memberActions = {
  auth(v) {
    authStep(v);
  },
  logout() {
    modal(
      '退出登录？',
      `<p>重新登录后可继续本次体验。</p><footer>${btn('close', '取消', 'outline')}${btn('auth', '退出登录', 'primary', 'login')}</footer>`,
    );
  },
  resend(v, b) {
    b.textContent = '已生成演示码';
    b.disabled = true;
    setTimeout(() => {
      b.disabled = false;
      b.textContent = '重新获取';
    }, 3000);
  },
  channel(v) {
    channel = v;
    render();
  },
  accent(v) {
    state.accent = v;
    render();
    $('[data-value="' + v + '"]').focus();
  },
  resolve(v) {
    fault = '';
    if (v === 'remote') Object.assign(state.prefs, { size: 18, theme: 'white' });
    render();
    toast('已更新本页偏好');
  },
  typeSettings() {
    setPrefs();
  },
  pref(v) {
    if (view === 'read') return readerActions.pref(v);
    if (v === 'default') state.prefs = { ...readingDefaults(), theme: state.prefs.theme };
    else {
      const [k, x] = v.split(':');
      state.prefs[k] = Number(x) || x;
    }
    setPrefs();
    panel.querySelector('[data-value="' + v + '"]').focus({ preventScroll: true });
  },
  settings() {
    modal(
      '学习偏好',
      `<label class="option">进入新题时自动发音<input type="checkbox" id="auto" ${state.auto ? 'checked' : ''}></label><footer>${btn('close', '完成', 'primary')}</footer>`,
    );
  },
};
document.querySelector('#popup').addEventListener('close', () => {
  if (!panel.open && view === 'account' && panel.classList.contains('prefs')) render();
});
