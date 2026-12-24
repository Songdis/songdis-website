import { request, setToken, removeToken, getToken } from "./core";


export interface RegisterPayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  password_confirmation: string;
  referral_code?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  email: string;
  password: string;
  password_confirmation: string;
  token: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
  new_password_confirmation: string;
}

export interface AuthUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  account_type?: string;
  created_at?: string;
  avatar_url?: string;
  /**
   * Set only on partner-portal logins. It is the partner discriminator rather than
   * `account_type`, which already carries plan tiers ('basic', 'growth', …) as well as
   * 'admin' — so a partner is identified by this being non-null, never by a magic string
   * in account_type.
   */
  partner_id?: number | null;
  locale?: string | null;
}

export interface AuthSuccessResponse {
  token: string;
  two_factor?: "email";
  challenge?: string;
  email_hint?: string;
  message?: string;
  user: AuthUser;
  /** Set when the sign-up code was a promo code; the plans page applies it. */
  promo?: { code: string; message: string } | null;
}

export interface SignupCodeCheck {
  valid: boolean;
  type: "referral" | "promo" | null;
  code: string | null;
  label: string | null;
  message: string;
}

/** Whether a sign-up code is a referral code or a promo code, and what it gives. */
export async function checkSignupCode(code: string) {
  return request<SignupCodeCheck>("/signup-code/check", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export interface ArtistProfile {
  id: number;
  full_name?: string;
  stage_name?: string;
  dob?: string;
  phone?: string;
  location?: string;
  bio?: string;
  twitter_url?: string;
  instagram_url?: string;
  facebook_url?: string;
  spotify_url?: string;
  apple_music_url?: string;
  tiktok_url?: string;
  youtube_url?: string;
  profile_image?: string;
  spotify_image_url?: string;
}

export interface ProfileResponse {
  status: string;
  profiles: ArtistProfile[];
}


export async function signUp(payload: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  referralCode?: string;
}) {
  // Split on any run of whitespace, not a single " ".
  //
  // The form takes one "Full Name" field and the API wants first_name and last_name, so the
  // split happens here. split(" ") broke on anything but exactly one plain space: two spaces
  // between names produced an empty token, so last_name came through with a leading space,
  // and a non-breaking space — which mobile keyboards insert — did not split at all, sending
  // the whole name as first_name and tripping the letters-only rule on the API.
  //
  // A single-word name still falls back to using it for both, which is what the API's
  // required last_name needs.
  const parts = payload.fullName.trim().split(/\s+/).filter(Boolean);
  const first_name = parts[0] ?? "";
  const last_name = parts.slice(1).join(" ") || first_name;

  return request<AuthSuccessResponse>("/register", {
    method: "POST",
    body: JSON.stringify({
      first_name,
      last_name,
      email: payload.email,
      password: payload.password,
      password_confirmation: payload.confirmPassword,
      ...(payload.referralCode ? { referral_code: payload.referralCode } : {}),
    }),
  });
}


export async function signIn(payload: LoginPayload) {
  const res = await request<AuthSuccessResponse>("/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (res.data?.token) {
    setToken(res.data.token);
  }


  if (res.data?.user) {
    try {
      sessionStorage.setItem("songdis_user", JSON.stringify(res.data.user));
    } catch {}
  }

  return res;
}


function keepSession(data: AuthSuccessResponse | null | undefined) {
  if (data?.token) setToken(data.token);
  if (data?.user) {
    try {
      sessionStorage.setItem("songdis_user", JSON.stringify(data.user));
    } catch {}
  }
}

export async function verifyLoginCode(payload: { challenge: string; code: string }) {
  const res = await request<AuthSuccessResponse & { restart?: boolean }>("/login/verify", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  keepSession(res.data);
  return res;
}

export async function startCodeLogin(email: string) {
  return request<{ two_factor: "email"; challenge: string; email_hint: string; message: string }>("/login/code", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function resendLoginCode(challenge: string) {
  return request<{ message: string }>("/login/resend", {
    method: "POST",
    body: JSON.stringify({ challenge }),
  });
}

export interface AccountSecurity {
  two_factor_email: boolean;
  email_hint: string;
  devices: { label: string | null; last_seen_at: string | null }[];
}

export async function getAccountSecurity() {
  return request<AccountSecurity>("/account/security", { method: "GET" }, true);
}

export async function startEmailCodes(enable: boolean) {
  return request<{ challenge?: string; email_hint?: string; two_factor_email?: boolean }>(
    "/account/security/email-codes",
    { method: "POST", body: JSON.stringify({ enable }) },
    true
  );
}

export async function confirmEmailCodes(challenge: string, code: string) {
  return request<{ two_factor_email: boolean }>(
    "/account/security/email-codes/confirm",
    { method: "POST", body: JSON.stringify({ challenge, code }) },
    true
  );
}

export async function logoutEverywhere() {
  const res = await request<{ message: string }>("/account/logout-everywhere", { method: "POST" }, true);
  if (!res.error) removeToken();
  return res;
}

export async function forgotPassword(payload: ForgotPasswordPayload) {
  return request<{ message: string }>("/forgot-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


export async function resetPassword(payload: {
  email: string;
  otp: string;       
  newPassword: string;
  confirmPassword: string;
}) {
  return request<{ message: string }>("/reset-password", {
    method: "POST",
    body: JSON.stringify({
      email: payload.email,
      token: payload.otp,
      password: payload.newPassword,
      password_confirmation: payload.confirmPassword,
    }),
  });
}


/**
 * First password for an invited (contract) artist.
 *
 * A different endpoint from resetPassword: this one also flips the account out of the
 * `invited` state and activates the contract subscription that was created with it, and it
 * takes the invitation token rather than a reset token.
 */
export async function setInvitedPassword(payload: {
  email: string;
  token: string;
  password: string;
  confirmPassword: string;
}) {
  return request<{ message: string }>("/auth/set-password", {
    method: "POST",
    body: JSON.stringify({
      email: payload.email,
      invitation_token: payload.token,
      password: payload.password,
      password_confirmation: payload.confirmPassword,
    }),
  });
}

export async function saveUserLocale(locale: string) {
  return request<{ success: boolean; locale: string }>(
    "/user/locale",
    { method: "PUT", body: JSON.stringify({ locale }) },
    true
  );
}

export async function getUser() {
  return request<AuthUser>("/user", { method: "GET" }, true);
}


export async function getProfile() {
  return request<ProfileResponse>("/profile", { method: "GET" }, true);
}

export interface CreateProfilePayload {
  full_name: string;
  stage_name: string;
  dob: string;
  location: string;
  phone: string;
  country_code: string;
  twitter_url: string;
  instagram_url: string;
  facebook_url: string;
  spotify_url: string;
  apple_music_url: string;
  tiktok_url: string;
  youtube_url: string;
  profile_image?: string;
  /** Required when creating; not sent on edit. */
  whatsapp_number?: string;
  whatsapp_consent?: boolean;
}


export async function createProfile(payload: CreateProfilePayload) {
  return request<ArtistProfile>("/create-profile", {
    method: "POST",
    body: JSON.stringify(payload),
  }, true);
}


export async function updateProfile(id: number, payload: CreateProfilePayload) {
  return request<ArtistProfile>(`/profile/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  }, true);
}

export interface SpotifyArtist {
  spotify_id: string;
  name: string;
  image_url: string;
  followers: number;
  popularity: number;
  genres: string[];
  spotify_url: string;
}


export async function searchSpotifyArtists(query: string) {
  return request<{ artists: SpotifyArtist[] }>(`/search/artists?query=${encodeURIComponent(query)}`, {
    method: "GET",
  }, true);
}

/**
 * Verify a Spotify artist URL.
 */
export async function verifySpotifyUrl(spotify_url: string) {
  return request<{ status: string; artist: SpotifyArtist }>("/verify-spotify-url", {
    method: "POST",
    body: JSON.stringify({ spotify_url }),
  }, true);
}

/**
 * Change password (authenticated).
 */
export async function changePassword(payload: ChangePasswordPayload) {
  return request<{ message: string }>(
    "/change-password",
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
    true
  );
}

/**
 * Log out. Clears the local token regardless of server response.
 */
export async function logout() {
  const res = await request<{ message: string }>(
    "/logout",
    { method: "POST" },
    true
  );
  removeToken();
  return res;
}

/**
 * Check if the user is currently authenticated.
 */
export function isAuthenticated(): boolean {
  return !!getToken();
}


export async function verifyOtp(payload: { email: string; otp: string }) {
  return request<{ message: string }>("/verify-otp", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


export async function resendOtp(email: string) {
  return request<{ message: string }>("/resend-otp", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}


export async function getGoogleAuthUrl() {
  return request<{ url: string }>("/auth/google/redirect", { method: "GET" });
}

export { getToken, setToken, removeToken };

export interface ArtistLookupResult {
  name: string;
  image_url: string | null;
  spotify_url: string;
  location: string | null;
  bio: string | null;
  genres: string[];
  links: Partial<Record<"instagram_url" | "twitter_url" | "facebook_url" | "youtube_url" | "apple_music_url", string>>;
}

/** Everything we can pre-fill for a new artist from their Spotify artist link. */
export async function lookupArtist(spotifyUrl: string) {
  return request<ArtistLookupResult>(
    "/artist-lookup",
    { method: "POST", body: JSON.stringify({ spotify_url: spotifyUrl }) },
    true
  );
}
