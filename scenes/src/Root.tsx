import { Still } from "remotion";
import { ContactScene, ContactsScene, DashboardScene, HeroScene, TasksScene, TeamScene, WonScene } from "./scenes";

/**
 * Staged stills for the public site (SPEC §9): real app captures from `public/captures/`
 * (made by `npm run screenshots` in the app) with a cursor, highlights and floating cards on top.
 * Rendered by `npm run stills` into the app's `public/scenes/`.
 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Still id="hero" component={HeroScene} width={1600} height={1000} defaultProps={{ locale: "ru" as const }} />
      <Still id="contacts" component={ContactsScene} width={1600} height={1000} defaultProps={{ locale: "ru" as const }} />
      <Still id="contact" component={ContactScene} width={1600} height={1000} defaultProps={{ locale: "ru" as const }} />
      <Still id="tasks" component={TasksScene} width={1600} height={1000} defaultProps={{ locale: "ru" as const }} />
      <Still id="team" component={TeamScene} width={1600} height={1000} defaultProps={{ locale: "ru" as const }} />
      <Still id="dashboard" component={DashboardScene} width={1600} height={1000} defaultProps={{ locale: "ru" as const }} />
      <Still id="won" component={WonScene} width={1000} height={1250} defaultProps={{ locale: "ru" as const }} />
    </>
  );
};
