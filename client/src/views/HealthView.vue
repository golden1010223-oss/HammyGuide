<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '@/api/http.js'
import PhotoFrame from '@/components/base/PhotoFrame.vue'
import SpeciesPicker from '@/components/base/SpeciesPicker.vue'

const router = useRouter()
const species = ref([])
const step = ref(1)
const error = ref('')
const sending = ref(false)
const form = reactive({
  species: 'syrian',
  newEnvironment: false,
  dietChange: false,
  coldEnvironment: false,
  activity: 'normal',
  appetite: 'normal',
  drinking: 'normal',
  stool: 'normal',
  weight: 'unknown',
  breathing: 'normal',
  signs: [],
  notes: '',
})
const signOptions = [
  ['bleeding', '有出血'],
  ['wound', '有開放性傷口'],
  ['eyeProlapse', '眼球突出'],
  ['swelling', '身體有腫塊或腫脹'],
  ['teeth', '牙齒過長或進食困難'],
  ['furLoss', '掉毛'],
  ['coldBody', '身體摸起來冰涼'],
  ['nails', '指甲過長'],
]

function toggleSign(id) {
  form.signs = form.signs.includes(id) ? form.signs.filter((item) => item !== id) : [...form.signs, id]
}

async function submit() {
  sending.value = true
  error.value = ''
  try {
    const result = await api('/health-check/evaluate', { method: 'POST', body: { ...form } })
    sessionStorage.setItem('hammyguide.health.v1', JSON.stringify({ form: { ...form }, result: result.data }))
    router.push('/health-check/result')
  } catch (err) {
    error.value = err.message
  } finally {
    sending.value = false
  }
}

onMounted(async () => {
  try { species.value = (await api('/species')).data } catch { species.value = [] }
})
</script>

<template>
  <main id="main" class="wrap section">
    <p class="kicker">Health check</p>
    <h1>健康檢查</h1>
    <div class="split">
      <PhotoFrame id="shubing-04" caption="鼠餅" sizes="(max-width: 800px) 100vw, 560px" />
      <div>
        <p class="banner banner-hot">這不是診斷，不會判斷病名，也不會建議任何藥物。水樣腹瀉、明顯沒精神、呼吸困難或出血，請立即就醫，就診前先電話確認。<RouterLink to="/vets">看就醫資訊</RouterLink></p>
        <p>第 {{ step }} / 4 步</p>
        <div v-if="step === 1" class="panel" style="padding:16px;display:grid;gap:12px">
          <div class="field">品種
            <SpeciesPicker v-model="form.species" />
          </div>
          <label><input v-model="form.newEnvironment" type="checkbox" /> 最近換了新環境</label>
          <label><input v-model="form.dietChange" type="checkbox" /> 最近換過食物</label>
          <label><input v-model="form.coldEnvironment" type="checkbox" /> 環境偏冷</label>
        </div>
        <div v-else-if="step === 2" class="panel" style="padding:16px;display:grid;gap:12px">
          <label class="field">精神 <select v-model="form.activity"><option value="normal">和平常差不多</option><option value="low">比平常少動</option><option value="lethargic">明顯沒精神</option></select></label>
          <label class="field">食慾 <select v-model="form.appetite"><option value="normal">正常</option><option value="reduced">變少</option><option value="none">完全不吃</option></select></label>
          <label class="field">喝水 <select v-model="form.drinking"><option value="normal">有在喝</option><option value="less">變少</option><option value="none">沒看到喝</option></select></label>
          <label class="field">糞便 <select v-model="form.stool"><option value="normal">成形</option><option value="soft">偏軟</option><option value="watery">水狀腹瀉</option><option value="wetTail">尾部或後軀濕黏</option></select></label>
          <label class="field">體重 <select v-model="form.weight"><option value="unknown">沒有量</option><option value="stable">穩定</option><option value="loss">下降</option><option value="gain">上升</option></select></label>
          <label class="field">呼吸 <select v-model="form.breathing"><option value="normal">平穩</option><option value="noisy">有聲音</option><option value="difficulty">看起來費力</option><option value="openMouth">張口呼吸</option></select></label>
        </div>
        <div v-else-if="step === 3" class="panel" style="padding:16px;display:grid;gap:8px">
          <label v-for="[id, label] in signOptions" :key="id"><input type="checkbox" :checked="form.signs.includes(id)" @change="toggleSign(id)" /> {{ label }}</label>
        </div>
        <div v-else class="panel" style="padding:16px">
          <label class="field">還想補充的觀察（不會被存到資料庫）
            <textarea v-model="form.notes" rows="4" maxlength="500" />
          </label>
        </div>
        <p v-if="error" class="banner">{{ error }}</p>
        <p style="display:flex;gap:8px;margin-top:12px">
          <button v-if="step > 1" class="btn btn-ghost" type="button" @click="step -= 1">上一步</button>
          <button v-if="step < 4" class="btn btn-primary" type="button" @click="step += 1">下一步</button>
          <button v-else class="btn btn-primary" type="button" :disabled="sending" @click="submit">{{ sending ? '評估中…' : '看結果' }}</button>
        </p>
      </div>
    </div>
  </main>
</template>
