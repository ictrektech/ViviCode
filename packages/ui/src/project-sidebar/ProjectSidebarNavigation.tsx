import { VosSidebar } from './VosSidebar.js';
import { Blocks, Bot, CalendarClock, Mail } from "lucide-react";
import { DesktopCommandIds, ZCODE_PRODUCT_FLAVOR } from "@zcode/shared";
import { usePlatform } from "@/hooks/usePlatform.js";
import { memo, useEffect, useRef, useSyncExternalStore } from "react";
import { TID_AUTOMATIONS_OPEN } from "@zcode/shared/test-ids";
import type { ProjectSidebarProps } from "@/project-sidebar/contract.js";
import { Button } from "@/components/ui/button.js";
import { NewTaskButtonGroup } from "@/NewTaskButtonGroup.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { WebRemoteControlDeviceHeader } from "@/web-remote-control/WebRemoteControlDeviceHeader.js";
import { NavPrimarySlot } from "@/extension-slots/index.js";

function subscribeMail(notify: () => void) {
  window.addEventListener("vivi-mail-change", notify);
  return () => window.removeEventListener("vivi-mail-change", notify);
}

const botVisible = () => document.documentElement.hasAttribute("data-vivi-bot-open");
const mailVisible = () => document.documentElement.hasAttribute("data-vivi-mail-open");

export function useMailOpen() {
  return useSyncExternalStore(subscribeMail, mailVisible, () => false);
}

/** 顶部导航只展示 Shell 的选中状态，路由仍由 Shell 唯一持有。 */
// 展开偏好会更新侧栏父组件；导航按原 props 和稳定命令隔离，避免无关菜单跟随渲染。
export const ProjectSidebarNavigation = memo(function ProjectSidebarNavigation({
  props,
  onCreate,
}: {
  props: Pick<
    ProjectSidebarProps,
    | "isDesktop"
    | "isWebRemoteControl"
    | "onOpenAutomations"
    | "automationsActive"
    | "onOpenPluginStore"
    | "pluginStoreActive"
    | "webRemoteControlWorkspaceSwitcher"
    | "navPrimarySlot"
    | "workspacePath"
    | "workspaceIdentity"
    | "workspaceRemoteSessionId"
  >;
  onCreate(): void;
}) {
  const { intl, locale } = useZCodeIntl();
  const platform = usePlatform();
  // 邮箱也可从 Agent 打开，按实际挂载状态覆盖原页面的高亮。
  const botOpen = useSyncExternalStore(subscribeMail, botVisible, () => false);
  const mailOpen = useMailOpen();
  const openBot = (globalThis as { viviOpenBot?: () => void }).viviOpenBot;
  const vos = (globalThis as { viviVosSidebar?: (input: unknown, locale: string) => Promise<unknown> }).viviVosSidebar;
  const mail = (globalThis as { viviOpenMail?: (locale: string) => void }).viviOpenMail;
  // 快捷键和命令面板不触发侧栏点击，目标变化时同样退出邮箱。
  const destination = JSON.stringify([props.automationsActive, props.pluginStoreActive, props.workspaceIdentity]);
  const previousDestination = useRef(destination);
  useEffect(() => {
    if (previousDestination.current !== destination) {
      previousDestination.current = destination;
      window.dispatchEvent(new Event("vivi-mail-dismiss"));
    }
  }, [destination]);
  const deviceNavigation = props.webRemoteControlWorkspaceSwitcher?.deviceNavigation;
  return (
    <div
      data-testid="sidebar-primary-navigation"
      className={`flex flex-col gap-1 px-2 py-3 ${props.isWebRemoteControl && !deviceNavigation ? "max-md:pt-11" : ""}`}
    >
      {/* Relay V2 远控：当前电脑是项目与任务的上一级，放在导航首行；手机端占用原顶部留白。 */}
      {deviceNavigation ? <WebRemoteControlDeviceHeader navigation={deviceNavigation} /> : null}
      <NewTaskButtonGroup onCreateTask={onCreate} />
      {/* 远控主视图会把自动化和插件市场重置为聊天；入口必须一同隐藏，避免点击无效。 */}
      {!props.isWebRemoteControl && props.onOpenAutomations ? (
        <Button
          variant="ghost"
          size="lg"
          className={`w-full justify-start gap-2 ${!botOpen && !mailOpen && props.automationsActive ? "bg-selected text-foreground" : ""}`}
          aria-pressed={!botOpen && !mailOpen && Boolean(props.automationsActive)}
          data-testid={TID_AUTOMATIONS_OPEN}
          // 点击事件不能进入业务导航的可选 automationId 参数。
          onClick={() => props.onOpenAutomations?.()}
        >
          <CalendarClock className="size-4" />
          {intl.formatMessage({ id: "workspace.openScheduledSettings" })}
        </Button>
      ) : null}
      {!props.isWebRemoteControl && (openBot || (props.isDesktop && ZCODE_PRODUCT_FLAVOR === "vivicode" && vos)) && (
        <Button variant="ghost" size="lg" className={`w-full justify-start gap-2 ${botOpen ? "bg-selected text-foreground" : ""}`} aria-pressed={botOpen} data-testid="vivibot-sidebar"
          onClick={() => openBot ? openBot() : void vos?.({ op: "vivibot" }, locale).catch(error => window.alert(String(error)))}>
          <Bot className="size-4" />ViviBot
        </Button>
      )}
      {!props.isWebRemoteControl && props.isDesktop && ZCODE_PRODUCT_FLAVOR === "vivicode" && vos && (
        <VosSidebar locale={locale} call={(input) => vos(input, locale)} />
      )}
      {!props.isWebRemoteControl && (mail || (props.isDesktop && ZCODE_PRODUCT_FLAVOR === "vivicode")) ? (
        <Button
          variant="ghost"
          size="lg"
          className={`w-full justify-start gap-2 ${mailOpen ? "bg-selected text-foreground" : ""}`}
          aria-pressed={mailOpen}
          data-testid="openmail-sidebar-open"
          onClick={() => mail ? mail(locale) : void platform.executeDesktopCommand(DesktopCommandIds.OpenMail).catch(() =>
            window.alert(locale.startsWith("zh") ? "无法打开邮箱" : "Unable to open Mail"))}
        >
          <Mail className="size-4" />
          {locale.startsWith("zh") ? "邮箱" : "Mail"}
        </Button>
      ) : null}
      {!props.isWebRemoteControl ? (
        <Button
          variant="ghost"
          size="lg"
          className={`w-full justify-start gap-2 ${!botOpen && !mailOpen && props.pluginStoreActive ? "bg-selected text-foreground" : ""}`}
          aria-pressed={!botOpen && !mailOpen && Boolean(props.pluginStoreActive)}
          data-testid="plugin-store-sidebar-open"
          onClick={() => props.onOpenPluginStore?.()}
        >
          <Blocks className="size-4" />
          {intl.formatMessage({ id: "workspace.openPluginsSettings" })}
        </Button>
      ) : null}
      {/* 扩展导航条目（nav.primary）：手机远控与「插件市场」一同隐藏；逻辑都在 extension-slots。 */}
      {!props.isWebRemoteControl && props.navPrimarySlot ? (
        <NavPrimarySlot
          workspacePath={props.workspacePath}
          {...(props.workspaceIdentity ? { workspaceIdentity: props.workspaceIdentity } : {})}
          {...(props.workspaceRemoteSessionId
            ? { workspaceRemoteSessionId: props.workspaceRemoteSessionId }
            : {})}
          {...props.navPrimarySlot}
        />
      ) : null}
    </div>
  );
});
