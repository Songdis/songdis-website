import { useTranslations } from "next-intl";

export default function AuthLoading() {
  const t = useTranslations("auth");
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#140C0C]">
      <div
        role="status"
        aria-label={t("loading")}
        className="h-9 w-9 rounded-full border-2 border-white/15 border-t-[#C30100] animate-spin"
      />
    </div>
  );
}
