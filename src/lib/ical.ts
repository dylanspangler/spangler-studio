type Call = {id:string; start:string; end:string; title:string};
export function callCalendar(calls: Call[], stamp = new Date()) {
  const utc = (value:string) => new Date(value).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
  const escape = (value:string) => value.replace(/\\/g,"\\\\").replace(/\r\n|\r|\n/g,"\\n").replace(/[,;]/g,"\\$&");
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Spangler Studio//Consultations//EN","CALSCALE:GREGORIAN","X-WR-CALNAME:Spangler Studio calls"];
  for (const call of calls) lines.push("BEGIN:VEVENT","UID:"+escape(call.id)+"@dsweddingfilm.com","DTSTAMP:"+utc(stamp.toISOString()),"DTSTART:"+utc(call.start),"DTEND:"+utc(call.end),"SUMMARY:"+escape(call.title),"END:VEVENT");
  lines.push("END:VCALENDAR");
  const encoder=new TextEncoder();
  return lines.map(line=>{
    let result="",length=0;
    for(const char of line) {
      const n=encoder.encode(char).length;
      if(length+n>75){result+="\r\n ";length=1;}
      result+=char;length+=n;
    }
    return result;
  }).join("\r\n")+"\r\n";
}
