import { ReactNode } from "react";

type AuthCardProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

export default function AuthCard({
  title,
  subtitle,
  children,
}: AuthCardProps) {
  return (
    <div className="w-full max-w-md rounded-3xl border border-white/60 bg-white p-8 shadow-xl">
      <h1 className="text-3xl font-bold tracking-tight text-[#1F2937]">
        {title}
      </h1>
      <p className="mt-3 text-sm leading-6 text-[#6B7280]">{subtitle}</p>
      <div className="mt-8">{children}</div>
    </div>
  );
}
