<script setup>
import { computed, ref, watch } from 'vue';
import AppButton from '../components/AppButton.vue';
import { hasFirebaseConfig } from '../config/firebase';
import {
  checkVerificationAndSync,
  isInstitutionalEmail,
  loginInstitutional,
  logoutInstitutional,
  registerInstitutional,
  resendVerificationEmail,
} from '../services/authService';
import { mascots } from '../theme';

const props = defineProps({
  pendingEmail: { type: String, default: '' },
  externalError: { type: String, default: '' },
});

const emit = defineEmits(['authenticated']);

const mode = ref('login'); // 'login' | 'register'
const name = ref('');
const email = ref('');
const password = ref('');
const error = ref('');
const info = ref('');
const busy = ref(false);
const localPendingEmail = ref('');

const activePendingEmail = computed(() => props.pendingEmail || localPendingEmail.value);

watch(
  () => props.externalError,
  (val) => {
    if (val) error.value = val;
  },
  { immediate: true }
);

function switchMode(nextMode) {
  mode.value = nextMode;
  error.value = '';
  info.value = '';
}

async function submit() {
  error.value = '';
  info.value = '';

  if (!hasFirebaseConfig) {
    error.value = 'Firebase não configurado. Preencha as variáveis VITE_FIREBASE_* no .env.';
    return;
  }

  const cleanEmail = email.value.trim().toLowerCase();
  if (mode.value === 'register' && !name.value.trim()) {
    error.value = 'Informe seu nome.';
    return;
  }
  if (!isInstitutionalEmail(cleanEmail)) {
    error.value = 'Use seu e-mail institucional (@edu.udesc.br para alunos ou @udesc.br para professores).';
    return;
  }
  if (password.value.length < 6) {
    error.value = 'A senha precisa ter pelo menos 6 caracteres.';
    return;
  }

  busy.value = true;
  try {
    if (mode.value === 'register') {
      const res = await registerInstitutional({
        name: name.value.trim(),
        email: cleanEmail,
        password: password.value,
      });
      localPendingEmail.value = res.email;
      info.value = 'Link de confirmação enviado para o seu e-mail institucional.';
    } else {
      const res = await loginInstitutional({
        email: cleanEmail,
        password: password.value,
      });
      if (res.status === 'pending_verification') {
        localPendingEmail.value = res.email;
        error.value = 'Sua conta ainda aguarda confirmação por e-mail.';
      } else {
        emit('authenticated', res.profile);
      }
    }
  } catch (err) {
    error.value = err.message || 'Erro ao autenticar.';
  } finally {
    busy.value = false;
  }
}

async function verifyNow() {
  error.value = '';
  info.value = '';
  busy.value = true;
  try {
    const res = await checkVerificationAndSync();
    if (res.status === 'pending_verification') {
      error.value = 'E-mail ainda não confirmado. Abra o link enviado para seu e-mail institucional.';
      return;
    }
    localPendingEmail.value = '';
    emit('authenticated', res.profile);
  } catch (err) {
    error.value = err.message || 'Não foi possível verificar sua confirmação.';
  } finally {
    busy.value = false;
  }
}

async function resendLink() {
  error.value = '';
  info.value = '';
  busy.value = true;
  try {
    await resendVerificationEmail();
    info.value = 'Novo link de confirmação enviado! Verifique sua caixa de entrada e spam.';
  } catch (err) {
    error.value = err.message || 'Não foi possível reenviar o link.';
  } finally {
    busy.value = false;
  }
}

async function backToLogin() {
  error.value = '';
  info.value = '';
  localPendingEmail.value = '';
  await logoutInstitutional();
}
</script>

<template>
  <div class="login-page">
    <div v-if="activePendingEmail" class="pending-card">
      <img :src="mascots.lendo" alt="Mascote lendo" class="mascot" />
      <h1 class="title">Confirme seu e-mail</h1>
      <p class="body">
        Enviamos um link de confirmação para
        <strong class="bold">{{ activePendingEmail }}</strong>.
        Sua conta permanece pendente até a ativação pelo link institucional.
      </p>
      <p v-if="info" class="info" aria-live="polite">{{ info }}</p>
      <p v-if="error" class="error" aria-live="polite">{{ error }}</p>

      <AppButton
        :label="busy ? 'Verificando...' : 'Já confirmei, entrar'"
        :disabled="busy"
        @click="verifyNow"
      />
      <AppButton
        label="Reenviar link de confirmação"
        variant="ghost"
        :disabled="busy"
        @click="resendLink"
      />
      <button type="button" class="link" :disabled="busy" @click="backToLogin">
        Voltar ao login / Corrigir dados
      </button>
    </div>

    <div v-else class="split">
      <section class="hero">
        <img :src="mascots.joinha" alt="Mascote da arara dando joinha" class="mascot hero-mascot" />
        <span class="pill">Introdução ao Cálculo • TADS / UDESC</span>
        <h1 class="brand">∑ Cálculo em Missões</h1>
        <p class="body hero-body">
          Pequenas missões, grandes descobertas. Sua base para Introdução ao Cálculo.
        </p>
      </section>

      <form class="form-card" @submit.prevent="submit" novalidate>
        <div class="mode-switch" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'login'"
            class="mode-tab"
            :class="{ 'is-active': mode === 'login' }"
            @click="switchMode('login')"
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'register'"
            class="mode-tab"
            :class="{ 'is-active': mode === 'register' }"
            @click="switchMode('register')"
          >
            Criar conta
          </button>
        </div>

        <div v-if="!hasFirebaseConfig" class="config-warn">
          Variáveis <code>VITE_FIREBASE_*</code> não configuradas no ambiente. Copie <code>.env.example</code> para <code>.env</code>.
        </div>

        <template v-if="mode === 'register'">
          <label class="label" for="login-name">Nome</label>
          <input
            id="login-name"
            v-model="name"
            type="text"
            placeholder="Como você quer ser chamado?"
            class="input"
          />
        </template>

        <label class="label" for="login-email">E-mail institucional</label>
        <input
          id="login-email"
          v-model="email"
          type="email"
          autocapitalize="none"
          placeholder="voce@edu.udesc.br"
          class="input"
        />
        <p class="email-hint">Alunos: @edu.udesc.br • Professores: @udesc.br</p>

        <label class="label" for="login-password">Senha</label>
        <input
          id="login-password"
          v-model="password"
          type="password"
          placeholder="Mínimo de 6 caracteres"
          class="input"
        />

        <p v-if="info" class="info" aria-live="polite">{{ info }}</p>
        <p v-if="error" class="error" aria-live="polite">{{ error }}</p>

        <div class="submit-wrap">
          <AppButton
            :label="busy ? 'Aguarde...' : mode === 'register' ? 'Criar conta' : 'Entrar'"
            type="submit"
            :disabled="busy"
          />
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.email-hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--muted);
}

.login-page {
  flex: 1;
  overflow-y: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 20px;
  background: var(--bg);
}

.split {
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.pill {
  display: none;
}

.form-card {
  display: flex;
  flex-direction: column;
}

.mode-switch {
  display: flex;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 14px;
  padding: 4px;
  margin-bottom: 10px;
}

.mode-tab {
  flex: 1;
  padding: 10px 12px;
  border-radius: 10px;
  font-weight: 800;
  font-size: 14px;
  color: var(--muted);
}

.mode-tab.is-active {
  background: var(--card);
  color: var(--primary);
  box-shadow: 0 2px 6px rgba(22, 35, 58, 0.08);
}

.config-warn {
  background: var(--gold-light);
  border: 1px solid var(--gold);
  border-radius: 12px;
  padding: 10px 12px;
  font-size: 12px;
  color: var(--text);
  margin: 6px 0;
}

.pending-card {
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
}

.mascot {
  width: 140px;
  height: 140px;
  object-fit: contain;
}

.brand {
  font-size: 26px;
  font-weight: 900;
  color: var(--accent);
  margin: 10px 0 0;
}

.title {
  font-size: 24px;
  font-weight: 900;
  color: var(--text);
  margin: 16px 0 0;
}

.body {
  font-size: 15px;
  color: var(--body);
  line-height: 22px;
  margin: 8px 0;
}

.bold {
  font-weight: 800;
  color: var(--text);
}

.label {
  font-weight: 800;
  color: var(--text);
  margin: 12px 0 6px;
  font-size: 14px;
}

.input {
  border: 2px solid var(--border);
  background: var(--surface);
  border-radius: 14px;
  padding: 13px 14px;
  font-size: 16px;
  color: var(--text);
  outline: none;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.input:focus {
  border-color: var(--primary);
  background: var(--card);
}

.info {
  color: var(--green-dark);
  background: var(--green-light);
  border-radius: 12px;
  padding: 10px 12px;
  font-weight: 700;
  margin: 12px 0 4px;
  font-size: 13px;
}

.error {
  color: var(--error);
  font-weight: 700;
  margin: 12px 0 0;
  font-size: 14px;
}

.submit-wrap {
  margin-top: 16px;
}

.link {
  color: var(--primary);
  font-weight: 800;
  padding: 14px;
  font-size: 15px;
}

@media (min-width: 820px) {
  .login-page {
    background: var(--surface);
    padding: 40px 32px;
  }

  .split {
    max-width: 940px;
    flex-direction: row;
    align-items: center;
    gap: 56px;
  }

  .hero {
    flex: 1;
    align-items: flex-start;
    text-align: left;
  }

  .hero-mascot {
    width: 210px;
    height: 210px;
  }

  .pill {
    display: inline-block;
    margin-top: 14px;
    padding: 6px 12px;
    border-radius: 999px;
    background: var(--primary-light);
    color: var(--primary);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.3px;
  }

  .brand {
    font-size: 34px;
    margin-top: 12px;
  }

  .hero-body {
    font-size: 17px;
    line-height: 26px;
    max-width: 400px;
  }

  .form-card {
    flex: 1;
    max-width: 420px;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 24px;
    padding: 28px 30px;
    box-shadow: 0 12px 32px rgba(22, 35, 58, 0.06);
  }

  .pending-card {
    max-width: 480px;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 24px;
    padding: 36px 32px;
    box-shadow: 0 12px 32px rgba(22, 35, 58, 0.06);
  }
}
</style>
