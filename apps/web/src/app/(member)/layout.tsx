import { PanelShell } from "@/features/auth/components/panel-shell";

export default function MemberLayout({ children }: LayoutProps<"/">) {
  return <PanelShell>{children}</PanelShell>;
}
