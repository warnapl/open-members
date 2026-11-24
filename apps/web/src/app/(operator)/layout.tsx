import { PanelShell } from "@/features/auth/components/panel-shell";

export default function OperatorLayout({ children }: LayoutProps<"/">) {
  return <PanelShell>{children}</PanelShell>;
}
