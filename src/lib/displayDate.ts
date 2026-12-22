export function displayDate(value?:string) {
  if(!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return value || "";
  const date = new Date(value+"T12:00:00Z");
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
}
