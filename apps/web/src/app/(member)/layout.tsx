import { PanelShell } from "@/features/auth/components/panel-shell";

export default function MemberLayout({ children }: LayoutProps<"/">) {
  return <PanelShell workspace="member">{children}</PanelShell>;
}
