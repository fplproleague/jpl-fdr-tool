// De goedgekeurde blessures en schorsingen (data/availability.json, zie docs/beschikbaarheid/BESCHIKBAARHEID_SPEC.md). Het
// bestand zit in de build: een nieuwe melding staat online zodra de wijziging gepusht en door Vercel
// gebouwd is. Welke meldingen zichtbaar zijn (goedgekeurd, zonder fout, niet vervallen), beslist de
// browser zelf met de huidige speeldag, zodat een melding ook zonder nieuwe build op tijd verdwijnt.
import raw from '../../data/availability.json';
import { CURRENT_GW, getGwDeadlineDate } from '../constants';
import { visibleReports, clubCheckState } from '../availabilityReports';

export const AVAILABILITY_DATA = raw;

export const VISIBLE_REPORTS = visibleReports(raw, CURRENT_GW);

// "Gecontroleerd op ..." per club, en of die controle verouderd is (spec §2.3).
export function clubCheck(club, currentGw = CURRENT_GW) {
  return clubCheckState(raw, club, currentGw > 1 ? getGwDeadlineDate(currentGw - 1) : null);
}
