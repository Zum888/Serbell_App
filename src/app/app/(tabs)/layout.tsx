import { TabsShell } from "@/components/mobile/tabs-shell";

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return <TabsShell>{children}</TabsShell>;
}
