import { RootShell } from "@/components/layout/RootShell";

export { metadata } from "@/components/layout/RootShell";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <RootShell locale="en">{children}</RootShell>;
}
