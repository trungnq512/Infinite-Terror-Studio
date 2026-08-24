export class TimeFormatterUtil {
  public static formatStandardGameTime(totalMinutes: number): string {
    const days = Math.floor(totalMinutes / (24 * 60)) + 1;
    const remainingMinutes = totalMinutes % (24 * 60);
    const hours = Math.floor(remainingMinutes / 60);
    const mins = remainingMinutes % 60;
    
    const formattedHours = String(hours).padStart(2, '0');
    const formattedMins = String(mins).padStart(2, '0');
    
    return `Ngày ${days} - ${formattedHours}:${formattedMins}`;
  }

  public static addMinutesToGameTime(currentTimeLabel: string, minutesToAdd: number): string {
    let days = 1;
    let hours = 8;
    let mins = 0;

    const match = currentTimeLabel.match(/Ngày\s+(\d+)\s*-\s*(\d+):(\d+)/i);
    if (match) {
      days = parseInt(match[1], 10) || 1;
      hours = parseInt(match[2], 10) || 0;
      mins = parseInt(match[3], 10) || 0;
    }

    const currentTotalMinutes = ((days - 1) * 24 * 60) + (hours * 60) + mins;
    const newTotalMinutes = Math.max(0, currentTotalMinutes + minutesToAdd);
    
    return this.formatStandardGameTime(newTotalMinutes);
  }
}
