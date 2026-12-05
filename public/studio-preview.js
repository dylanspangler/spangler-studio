// Used only by exported demo pages. Keep sample messages and reminders in this tab.
(() => {
  const baseFetch = window.fetch.bind(window);
  const read = key => JSON.parse(sessionStorage.getItem(key) || "[]");
  const ok = () => Response.json({ok:true});
  window.fetch = async function(input, options) {
    const path = new URL(input instanceof Request ? input.url : input, location.origin).pathname;
    if(path === "/api/wedding-date") {
      // Demo only: every Saturday in June 2027 is booked so the referral panel can be seen.
      const date = new URL(input instanceof Request ? input.url : input, location.origin).searchParams.get("date") || "";
      const day = new Date(date + "T12:00:00Z");
      if (date.startsWith("2027-06") && day.getUTCDay() === 6) return Response.json({status:"booked",referrals:[
        {name:"Sample Films (example)",website:"",discount:"10%"},{name:"Example Wedding Co. (example)",website:"",discount:"$250"}]});
      return Response.json({status:"available"});
    }
    if ((options?.method || (input instanceof Request && input.method) || "GET").toUpperCase() === "GET") return baseFetch(input,options);
    const body = JSON.parse(options?.body || "{}");
    if(path === "/api/inquiries") {
      const samples=read("studio-samples");
      const kind = {wedding:"Wedding",business:"Commercial",realestate:"Listing"}[body.kind];
      if(!kind) return Response.json({error:"Unknown inquiry type"},{status:400});
      samples.push({id:crypto.randomUUID(),title:kind+" landing page · sample inquiry",contact_id:"",action:"Review demo inquiry",due:new Date(Date.now()+86400000).toISOString().slice(0,19).replace("T"," "),path:"/admin/automations/"});
      sessionStorage.setItem("studio-samples",JSON.stringify(samples));
      return ok();
    }
    if(path==="/api/admin/action" && body.action==="finish-followup") {
      sessionStorage.setItem("studio-completed",JSON.stringify([...new Set([...read("studio-completed"),body.id])]));
      return ok();
    }
    return Response.json({error:"This action is available in the connected CRM."},{status:403});
  };
  document.addEventListener("click",e=>{
    const link=e.target.closest("a[href]");
    if(!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const url=new URL(link.href);
    if (url.origin === location.origin && url.pathname === "/" && !location.pathname.startsWith("/admin")) {
      e.preventDefault();e.stopImmediatePropagation();location.assign("/website/");return;
    }
    if(url.origin!==location.origin || !/^\/(admin|request|book|pay|d|estimate|sign|q|project|inquire|films|packages|faq|media)(\/|$)/.test(url.pathname)) return;
    e.preventDefault();e.stopImmediatePropagation();
    const root=url.pathname.replace(/\/+$/,"");
    let variant="";
    if(root==="/admin/contacts" && ["recent","wedding","added","name"].includes(url.searchParams.get("sort"))) variant="/"+url.searchParams.get("sort");
    if(root==="/admin/opportunities" && ["business","realestate"].includes(url.searchParams.get("pipeline"))) variant="/"+url.searchParams.get("pipeline");
    if(root==="/admin/conversations" && /^c_[a-z]+$/.test(url.searchParams.get("c")||"")) variant="/"+url.searchParams.get("c");
    location.assign(root+variant+"/"+url.search+url.hash);
  },true);
  document.addEventListener("submit",e=>{
    if(e.target.matches('form[data-invoice-preview="true"], form[data-preview-local="true"]') || /^\/(request|inquire)(\/|$)/.test(location.pathname) || location.pathname.replace(/\/+$/, "") === "/media/contact" || location.pathname.replace(/\/+$/,"")==="/book")return;
    e.preventDefault();e.stopImmediatePropagation();alert("This form is available in the connected CRM.");
  },true);
})();
