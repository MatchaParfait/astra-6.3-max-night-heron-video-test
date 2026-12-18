import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

export default defineConfig({
  base:'./',
  build:{
    rollupOptions:{
      input:{
        index:fileURLToPath(new URL('./index.html',import.meta.url)),
        wetland:fileURLToPath(new URL('./wetland-explorer.html',import.meta.url)),
        firstSketch:fileURLToPath(new URL('./first-sketch.html',import.meta.url)),
        motionReview:fileURLToPath(new URL('./motion-review.html',import.meta.url)),
        storyEdit:fileURLToPath(new URL('./story-edit.html',import.meta.url)),
      },
    },
  },
});
