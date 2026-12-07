const SESSION_STORAGE_KEY = "zumrad-customer-session";

export class SupabaseCustomerAuth {
  constructor(config) {
    this.config = config;
    this.session = null;
    this.storageWarning = "";

    try {
      const savedSession = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (savedSession) this.session = JSON.parse(savedSession);
    } catch (error) {
      this.storageWarning = `Sessiyani ushbu brauzer oynasida saqlab bo‘lmadi: ${error.message}`;
    }
  }

  get user() {
    return this.session?.user || null;
  }

  async request(path, body, accessToken = this.config.supabaseAnonKey) {
    const response = await fetch(`${this.config.supabaseUrl.replace(/\/$/, "")}${path}`, {
      method: "POST",
      headers: {
        apikey: this.config.supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      const error = new Error(data?.msg || data?.message || `Supabase Auth xato qaytardi (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return data;
  }

  saveSession(session) {
    if (!session?.access_token || !session?.refresh_token) {
      this.session = null;
      return;
    }
    const expiresIn = Number(session.expires_in) || 3600;
    this.session = {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: Number(session.expires_at) || Math.floor(Date.now() / 1000) + expiresIn,
      user: session.user || this.session?.user || null,
    };
    try {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(this.session));
    } catch (error) {
      this.storageWarning = `Sessiya faqat shu sahifa ochiq turganda amal qiladi: ${error.message}`;
    }
  }

  clearSession() {
    this.session = null;
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch (error) {
      this.storageWarning = `Brauzer sessiyasini tozalashda xatolik: ${error.message}`;
    }
  }

  async restore() {
    if (!this.session?.access_token) return null;
    await this.getAccessToken();
    return this.user;
  }

  async getAccessToken() {
    if (!this.session?.access_token) return "";
    if (this.session.expires_at - Math.floor(Date.now() / 1000) > 45) {
      return this.session.access_token;
    }
    try {
      const refreshed = await this.request("/auth/v1/token?grant_type=refresh_token", {
        refresh_token: this.session.refresh_token,
      });
      this.saveSession(refreshed);
      return this.session?.access_token || "";
    } catch (error) {
      this.clearSession();
      throw new Error(`Kirish sessiyasi yangilanmadi. Qayta kiring: ${error.message}`);
    }
  }

  async registerEmail({ fullName, email, password }) {
    const result = await this.request("/auth/v1/signup", {
      email,
      password,
      data: { full_name: fullName },
    });
    if (result?.access_token) this.saveSession(result);
    return result;
  }

  async signInEmail({ email, password }) {
    const result = await this.request("/auth/v1/token?grant_type=password", { email, password });
    this.saveSession(result);
    return result;
  }

  async sendPhoneOtp({ phone, fullName, createUser }) {
    return this.request("/auth/v1/otp", {
      phone,
      create_user: createUser,
      ...(createUser ? { data: { full_name: fullName } } : {}),
    });
  }

  async verifyPhoneOtp({ phone, token }) {
    const result = await this.request("/auth/v1/verify", {
      phone,
      token,
      type: "sms",
    });
    this.saveSession(result);
    return result;
  }

  async signOut() {
    const token = this.session?.access_token || "";
    this.clearSession();
    if (token) await this.request("/auth/v1/logout", {}, token);
  }
}
