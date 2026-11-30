import { ActivatedRouteSnapshot, RouterStateSnapshot } from "@angular/router";
import { LeaveConfirmation, unsavedChangesGuard } from "./unsaved-changes.guard";

describe('unsavedChangesGuard', () => {
  const route = {} as ActivatedRouteSnapshot;
  const current = { url: '/projects/1' } as RouterStateSnapshot;

  it('pregunta a la pantalla pasándole la URL de destino', () => {
    const asked: string[] = [];
    const screen: LeaveConfirmation = {
      canLeave: (url) => {
        asked.push(url);
        return url === '/projects';
      },
    };

    expect(unsavedChangesGuard(screen, route, current, { url: '/projects' } as RouterStateSnapshot)).toBe(true);
    expect(unsavedChangesGuard(screen, route, current, { url: '/groups' } as RouterStateSnapshot)).toBe(false);
    expect(asked).toEqual(['/projects', '/groups']);
  });
});