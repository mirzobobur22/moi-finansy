<script setup lang="ts">
import { ref } from 'vue'
import { createWorkbook } from './xlsx'
import { download } from './backup'
import type { FinanceData } from './database'
const props=defineProps<{data:FinanceData}>()
const period=ref('month'), from=ref(''), to=ref(''), error=ref('')
const local=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
function generate(){const now=new Date();let a='',b='';if(period.value==='month'){a=local(new Date(now.getFullYear(),now.getMonth(),1));b=local(new Date(now.getFullYear(),now.getMonth()+1,0))}else if(period.value==='previous'){a=local(new Date(now.getFullYear(),now.getMonth()-1,1));b=local(new Date(now.getFullYear(),now.getMonth(),0))}else if(period.value==='year'){a=local(new Date(now.getFullYear(),0,1));b=local(new Date(now.getFullYear(),11,31))}else if(period.value==='custom'){a=from.value;b=to.value;if(!a||!b||a>b){error.value='Выберите корректный период.';return null}} error.value='';const bytes=createWorkbook(props.data,a,b);return new File([bytes as BlobPart],`Finance_${a || 'all'}_${b || 'all'}.xlsx`,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
function save(){const file=generate();if(file)download(file,file.name)}
async function share(){const file=generate();if(!file)return;try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'Мои финансы'});else error.value='Меню «Поделиться» недоступно. Сохраните файл и поделитесь им через приложение «Файлы».'}catch(e){if(e instanceof Error && e.name!=='AbortError')error.value='Не удалось открыть меню «Поделиться».'}}
</script>
<template><section class="card filters"><h2>Экспорт Excel</h2><label>Период<select v-model="period"><option value="month">Текущий месяц</option><option value="previous">Предыдущий месяц</option><option value="year">Текущий год</option><option value="all">Вся история</option><option value="custom">Произвольный период</option></select></label><div v-if="period==='custom'" class="two"><label>С<input v-model="from" type="date"></label><label>По<input v-model="to" type="date"></label></div><p v-if="error" class="alert">{{ error }}</p><button class="secondary" @click="save">Сохранить XLSX</button><button class="secondary" @click="share">Поделиться XLSX</button></section></template>
