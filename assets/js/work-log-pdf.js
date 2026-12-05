(function(){
  "use strict";

  function safeText(value,fallback){
    var text=String(value==null?"":value).replace(/[\u2010-\u2015\u2212]/g,"-").replace(/\s+/g," ").trim();
    return text||fallback||"No registrado";
  }
  function dateLabel(value){
    if(!value)return "No registrado";
    var parts=value.split("-").map(Number),date=new Date(parts[0],parts[1]-1,parts[2]);
    return isNaN(date.getTime())?value:date.toLocaleDateString("es-EC",{day:"2-digit",month:"long",year:"numeric"});
  }
  function money(value,currency){
    try{return new Intl.NumberFormat("es-EC",{style:"currency",currency:currency||"USD",maximumFractionDigits:2}).format(Number(value)||0);}
    catch(error){return (Number(value)||0).toFixed(2)+" "+(currency||"USD");}
  }
  function number(value){return new Intl.NumberFormat("es-EC",{maximumFractionDigits:2}).format(Number(value)||0);}
  function sum(list,selector){return list.reduce(function(total,item){return total+(Number(selector(item))||0);},0);}

  window.generateWorkBookPdf=function(input){
    if(!window.jspdf||!window.jspdf.jsPDF)throw new Error("jsPDF no está disponible");
    var JsPDF=window.jspdf.jsPDF,doc=new JsPDF({orientation:"portrait",unit:"mm",format:"a4"});
    if(typeof doc.autoTable!=="function")throw new Error("AutoTable no está disponible");
    var project=input.project||{},tasks=input.tasks||[],materials=input.materials||[],logs=(input.logs||[]).slice().sort(function(a,b){return String(a.date).localeCompare(String(b.date));}),period=input.period==="month"?"MENSUAL":"SEMANAL",range=input.range||{},currency=project.currency||"USD",pageWidth=doc.internal.pageSize.getWidth(),pageHeight=doc.internal.pageSize.getHeight(),margin=14;

    function drawHeader(){
      doc.setFillColor(31,72,105);doc.rect(0,0,pageWidth,27,"F");
      doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(10);doc.text("ASSEMBLAI",margin,10);
      doc.setFontSize(15);doc.text("LIBRO DE OBRA",margin,18);
      doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text("INFORME "+period,pageWidth-margin,10,{align:"right"});
      doc.text(dateLabel(range.start)+" - "+dateLabel(range.end),pageWidth-margin,17,{align:"right"});
    }
    function drawFooter(){
      doc.setDrawColor(195,207,216);doc.setLineWidth(.25);doc.line(margin,pageHeight-12,pageWidth-margin,pageHeight-12);
      doc.setTextColor(91,105,116);doc.setFont("helvetica","normal");doc.setFontSize(7);
      doc.text("Documento generado desde los registros disponibles de la obra.",margin,pageHeight-7);
      doc.text("Página "+doc.internal.getCurrentPageInfo().pageNumber,pageWidth-margin,pageHeight-7,{align:"right"});
    }
    function section(title,body,y){
      if(y>pageHeight-42){doc.addPage();y=35;drawHeader();drawFooter();}
      doc.setFillColor(48,99,138);doc.rect(margin,y,pageWidth-margin*2,8,"F");doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(8);doc.text(title,margin+2.5,y+5.4);
      doc.autoTable({startY:y+8,body:body,theme:"grid",margin:{left:margin,right:margin,top:34,bottom:18},styles:{font:"helvetica",fontSize:8,cellPadding:2.5,lineColor:[210,219,225],lineWidth:.2,textColor:[38,48,55],overflow:"linebreak"},alternateRowStyles:{fillColor:[247,249,250]},columnStyles:{0:{cellWidth:49,fontStyle:"bold",fillColor:[241,245,247]},1:{cellWidth:"auto"}},didDrawPage:function(){drawHeader();drawFooter();}});
      return doc.lastAutoTable.finalY+5;
    }
    function table(title,headers,rows,y,widths){
      if(y>pageHeight-48){doc.addPage();y=35;drawHeader();drawFooter();}
      doc.setFillColor(48,99,138);doc.rect(margin,y,pageWidth-margin*2,8,"F");doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(8);doc.text(title,margin+2.5,y+5.4);
      var tableY=y+8;
      var emptyRow=headers.map(function(_,index){return index===0?"Sin registros":"-";});
      doc.autoTable({startY:tableY,head:[headers],body:rows.length?rows:[emptyRow],theme:"grid",margin:{left:margin,right:margin,top:34,bottom:18},styles:{font:"helvetica",fontSize:7.5,cellPadding:2.2,lineColor:[210,219,225],lineWidth:.2,textColor:[38,48,55],overflow:"linebreak"},headStyles:{fillColor:[229,236,241],textColor:[35,53,68],fontStyle:"bold"},alternateRowStyles:{fillColor:[247,249,250]},columnStyles:widths||{},didDrawPage:function(){drawHeader();drawFooter();}});
      return doc.lastAutoTable.finalY+6;
    }

    drawHeader();
    var y=34;
    y=section("IDENTIFICACIÓN DE LA OBRA",[
      ["Proyecto",safeText(project.name)],
      ["Tipo de obra",safeText(project.type)],
      ["Ubicación",safeText(project.location)],
      ["Propietario / cliente",safeText(project.clientName)],
      ["Contratista",safeText(project.contractor)],
      ["Director de obra",safeText(project.director)],
      ["Alcance",safeText(project.scope)],
      ["Área",project.area?number(project.area)+" "+safeText(project.areaUnit):"No registrado"],
      ["Fecha de inicio",dateLabel(project.start)],
      ["Fecha estimada de fin",dateLabel(project.endDate)]
    ],y);

    var personnel=Array.isArray(project.personnel)?project.personnel.filter(function(member){return member&&(member.role||member.quantity);}):[];
    var personnelRows=personnel.map(function(member){var quantity=Number(member.quantity)||0;return [safeText(member.role),number(quantity)+" "+(quantity===1?"persona":"personas")];});
    if(!personnelRows.length)personnelRows=[["Cargos no registrados",project.crew?number(project.crew)+" personas en cuadrilla":"No registrado"]];
    y=table("PERSONAL ASIGNADO",["Cargo / función","Cantidad"],personnelRows,y,{0:{cellWidth:112},1:{cellWidth:54,halign:"center"}});

    var taskRows=logs.map(function(log){return [dateLabel(log.date),safeText(log.task),number(log.qty)+" "+safeText(log.unit,""),number(log.people),number(log.hours)+" h"];});
    y=table("ACTIVIDADES EJECUTADAS EN EL PERÍODO",["Fecha","Actividad","Cantidad","Personas","Horas"],taskRows,y,{0:{cellWidth:26},1:{cellWidth:58},2:{cellWidth:34,halign:"right"},3:{cellWidth:26,halign:"center"},4:{cellWidth:22,halign:"right"}});

    var incidentRows=logs.filter(function(log){return String(log.notes||"").trim();}).map(function(log){return [dateLabel(log.date),safeText(log.notes)];});
    if(!incidentRows.length)incidentRows=[["Período","Sin incidencias o notas registradas."]];
    y=table("INCIDENCIAS Y OBSERVACIONES",["Fecha","Detalle"],incidentRows,y,{0:{cellWidth:30},1:{cellWidth:128}});

    var materialNames={};materials.forEach(function(material){materialNames[material.name]=material.unit||"unid.";});
    var consumedRows=[];
    logs.forEach(function(log){Object.keys(log.consumed||{}).forEach(function(name){var item=log.costBreakdown&&Array.isArray(log.costBreakdown.items)?log.costBreakdown.items.find(function(entry){return entry.name===name;}):null;consumedRows.push([dateLabel(log.date),safeText(name),number(log.consumed[name])+" "+safeText(materialNames[name],"unid."),item&&item.unitPrice!=null?money(item.unitPrice,currency):"No registrado",item?money(item.total,currency):"Sin desglose"]);});});
    y=table("MATERIALES UTILIZADOS",["Fecha","Material","Cantidad","Precio/u.","Costo"],consumedRows,y,{0:{cellWidth:26},1:{cellWidth:58},2:{cellWidth:34,halign:"right"},3:{cellWidth:28,halign:"right"},4:{cellWidth:22,halign:"right"}});

    var known=logs.filter(function(log){return log.costBreakdown&&log.costBreakdown.materials!=null;}),legacy=logs.filter(function(log){return !log.costBreakdown||log.costBreakdown.materials==null;}),costRows=[["Período del informe",dateLabel(range.start)+" - "+dateLabel(range.end)]];
    if(known.length){costRows.push(["Materiales",money(sum(known,function(log){return log.costBreakdown.materials;}),currency)]);costRows.push(["Mano de obra",money(sum(known,function(log){return log.costBreakdown.labor;}),currency)]);costRows.push(["Otros gastos",money(sum(known,function(log){return log.costBreakdown.other;}),currency)]);}
    var missingPrices=Array.from(new Set(known.reduce(function(all,log){return all.concat(log.costBreakdown.missingPrices||[]);},[])));
    if(missingPrices.length)costRows.push(["Materiales sin precio unitario",missingPrices.join(", ")+"; costo no incluido"]);
    if(known.some(function(log){return log.costBreakdown.laborRateMissing;}))costRows.push(["Mano de obra sin tarifa","Tarifa diaria por persona no registrada en algunas jornadas"]);
    if(known.some(function(log){return log.costBreakdown.laborHoursMissing;}))costRows.push(["Jornada sin duración prevista","Horas por jornada no registradas; mano de obra no calculada"]);
    if(legacy.length)costRows.push(["Gasto registrado sin desglose",money(sum(legacy,function(log){return log.cost;}),currency)+" ("+legacy.length+" jornadas)"]);
    if(!costRows.length)costRows=[["Sin gastos registrados",money(0,currency)]];
    costRows.push(["TOTAL REGISTRADO",money(sum(logs,function(log){return log.cost;}),currency)]);
    if(y>pageHeight-18-16*(costRows.length+2)){doc.addPage();y=35;drawHeader();drawFooter();}
    y=table("RESUMEN DE GASTOS DEL PERÍODO",["Concepto","Valor"],costRows,y,{0:{cellWidth:104},1:{cellWidth:60,halign:"right"}});

    var notesY=Math.max(y+4,doc.lastAutoTable.finalY+8);
    if(notesY<=pageHeight-38){
      doc.setDrawColor(108,126,139);doc.line(margin,notesY+8,78,notesY+8);doc.line(pageWidth-78,notesY+8,pageWidth-margin,notesY+8);
      doc.setTextColor(76,91,102);doc.setFont("helvetica","normal");doc.setFontSize(8);
      doc.text("Responsable de obra",margin,notesY+13);doc.text("Propietario / delegado",pageWidth-margin,notesY+13,{align:"right"});
      doc.setFontSize(7);doc.text("Estimaciones referenciales; validar antes de usar para control contable.",margin,notesY+21,{maxWidth:pageWidth-margin*2});
    }

    var pageCount=doc.internal.getNumberOfPages();
    for(var page=1;page<=pageCount;page++){doc.setPage(page);drawHeader();drawFooter();}
    var slug=safeText(project.name,"obra").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"obra";
    return {blob:doc.output("blob"),filename:"libro-de-obra-"+slug+"-"+range.start+"-"+range.end+".pdf"};
  };
})();
