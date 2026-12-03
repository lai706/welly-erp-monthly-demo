<script setup lang="ts">
import AppFooter from '@/components/AppFooter.vue'
import AppHeader from '@/components/AppHeader.vue'
import CheckStep from '@/components/steps/CheckStep.vue'
import PackageStep from '@/components/steps/PackageStep.vue'
import ReportStep from '@/components/steps/ReportStep.vue'
import SampleDialog from '@/components/SampleDialog.vue'
import RestoreStep from '@/components/steps/RestoreStep.vue'
import UploadStep from '@/components/steps/UploadStep.vue'
import { useWorkspace } from '@/composables/useWorkspace'

const ws = useWorkspace()
</script>

<template>
  <div class="app">
    <AppHeader />
    <main class="wrap">
      <UploadStep v-if="ws.state.step === 0" />
      <CheckStep
        v-else-if="ws.state.step === 1 && ws.state.file && ws.state.clean"
        :key="ws.state.loadId"
        :file="ws.state.file"
        :clean="ws.state.clean"
        :focus-row="ws.state.pendingFocus"
      />
      <ReportStep
        v-else-if="ws.state.step === 2 && ws.report.value"
        :key="ws.state.loadId"
        :report="ws.report.value"
      />
      <PackageStep
        v-else-if="ws.state.step === 3 && ws.report.value && ws.codes.value"
        :key="ws.state.loadId"
        :report="ws.report.value"
        :codes="ws.codes.value"
      />
      <RestoreStep
        v-else-if="ws.state.step === 4 && ws.codes.value"
        :key="ws.state.loadId"
        :codes="ws.codes.value"
      />
    </main>
    <AppFooter />
    <SampleDialog />
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
main {
  flex: 1;
  width: 100%;
  padding-block: 28px 40px;
}
</style>
