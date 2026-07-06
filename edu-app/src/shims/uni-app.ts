import { onMounted, onUnmounted, getCurrentInstance } from 'vue'
import type { Router } from 'vue-router'

let routerInstance: Router | null = null

export function setRouter(router: Router) {
  routerInstance = router
}

export function onLoad(callback: (options: Record<string, any>) => void) {
  onMounted(() => {
    const instance = getCurrentInstance()
    const route = instance?.proxy?.$route
    if (route) {
      callback(route.query as Record<string, any>)
    } else {
      callback({})
    }
  })
}

export function onShow(callback: () => void) {
  onMounted(() => {
    callback()
  })
}

export function onReady(callback: () => void) {
  onMounted(() => {
    callback()
  })
}

export function onUnload(callback: () => void) {
  onUnmounted(() => {
    callback()
  })
}

export function onLaunch(callback: () => void) {
  onMounted(() => {
    callback()
  })
}

export function onHide(callback: () => void) {
  onUnmounted(() => {
    callback()
  })
}

function parseUrl(url: string) {
  return url
}

const uni = {
  navigateTo({ url, success, fail, complete }: any) {
    try {
      if (routerInstance) {
        routerInstance.push(parseUrl(url))
      } else {
        window.location.href = url
      }
      success?.()
    } catch (e: any) {
      fail?.(e)
    } finally {
      complete?.()
    }
  },

  switchTab({ url, success, fail, complete }: any) {
    try {
      if (routerInstance) {
        routerInstance.replace(parseUrl(url))
      } else {
        window.location.replace(url)
      }
      success?.()
    } catch (e: any) {
      fail?.(e)
    } finally {
      complete?.()
    }
  },

  redirectTo({ url, success, fail, complete }: any) {
    try {
      if (routerInstance) {
        routerInstance.replace(parseUrl(url))
      } else {
        window.location.replace(url)
      }
      success?.()
    } catch (e: any) {
      fail?.(e)
    } finally {
      complete?.()
    }
  },

  reLaunch({ url, success, fail, complete }: any) {
    try {
      if (routerInstance) {
        routerInstance.replace(parseUrl(url))
      } else {
        window.location.replace(url)
      }
      success?.()
    } catch (e: any) {
      fail?.(e)
    } finally {
      complete?.()
    }
  },

  navigateBack({ delta = 1 } = {}) {
    if (routerInstance) {
      routerInstance.go(-delta)
    } else {
      history.go(-delta)
    }
  },

  showLoading({ title = '加载中...' }: any) {
    let el = document.getElementById('uni-loading')
    if (!el) {
      el = document.createElement('div')
      el.id = 'uni-loading'
      el.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.35);z-index:99999;display:flex;align-items:center;justify-content:center;'
      el.innerHTML = `<div style="background:rgba(0,0,0,0.75);color:#fff;padding:16px 28px;border-radius:8px;text-align:center;min-width:120px;"><div style="margin-bottom:8px;font-size:20px;">⏳</div><div style="font-size:14px;">${title}</div></div>`
      document.body.appendChild(el)
    }
  },

  hideLoading() {
    const el = document.getElementById('uni-loading')
    if (el) el.remove()
  },

  showToast({ title, icon = 'none', duration = 2000 }: any) {
    let el = document.getElementById('uni-toast')
    if (el) el.remove()
    el = document.createElement('div')
    el.id = 'uni-toast'
    const iconText = icon === 'success' ? '✅' : icon === 'error' ? '❌' : icon === 'loading' ? '⏳' : ''
    el.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(0,0,0,0.75);color:#fff;padding:12px 24px;border-radius:8px;font-size:14px;z-index:99999;text-align:center;white-space:nowrap;pointer-events:none;'
    el.innerHTML = iconText ? `<div style="font-size:20px;margin-bottom:4px;">${iconText}</div><div>${title}</div>` : `<div>${title}</div>`
    document.body.appendChild(el)
    setTimeout(() => el?.remove(), duration)
  },

  showModal({ title = '', content = '', success, showCancel = true, cancelText = '取消', confirmText = '确定' }: any) {
    // 移除已存在的弹窗
    let old = document.getElementById('uni-modal')
    if (old) old.remove()

    const mask = document.createElement('div')
    mask.id = 'uni-modal'
    mask.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.45);z-index:99998;display:flex;align-items:center;justify-content:center;padding:40px;'

    const box = document.createElement('div')
    box.style.cssText = 'background:#fff;border-radius:16px;width:100%;max-width:300px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;'

    const body = document.createElement('div')
    body.style.cssText = 'padding:24px 20px;text-align:center;'

    if (title) {
      const t = document.createElement('div')
      t.style.cssText = 'font-size:17px;font-weight:700;color:#333;margin-bottom:8px;'
      t.textContent = title
      body.appendChild(t)
    }
    if (content) {
      const c = document.createElement('div')
      c.style.cssText = 'font-size:14px;color:#666;line-height:1.6;'
      c.textContent = content
      body.appendChild(c)
    }

    const footer = document.createElement('div')
    footer.style.cssText = 'display:flex;border-top:1px solid #f0f0f0;'

    if (showCancel) {
      const cancelBtn = document.createElement('button')
      cancelBtn.style.cssText = 'flex:1;padding:14px 0;border:none;background:#fff;font-size:15px;color:#666;cursor:pointer;border-right:1px solid #f0f0f0;'
      cancelBtn.textContent = cancelText
      cancelBtn.onclick = () => {
        mask.remove()
        success?.({ confirm: false, cancel: true })
      }
      footer.appendChild(cancelBtn)
    }

    const confirmBtn = document.createElement('button')
    confirmBtn.style.cssText = 'flex:1;padding:14px 0;border:none;background:#fff;font-size:15px;color:#2b7efb;font-weight:600;cursor:pointer;'
    confirmBtn.textContent = confirmText
    confirmBtn.onclick = () => {
      mask.remove()
      success?.({ confirm: true, cancel: false })
    }
    footer.appendChild(confirmBtn)

    box.appendChild(body)
    box.appendChild(footer)
    mask.appendChild(box)
    document.body.appendChild(mask)
  },

  showActionSheet({ itemList = [], success, fail, complete }: any) {
    let old = document.getElementById('uni-action-sheet')
    if (old) old.remove()

    const mask = document.createElement('div')
    mask.id = 'uni-action-sheet'
    mask.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.45);z-index:99997;display:flex;flex-direction:column;justify-content:flex-end;padding:0 12px 12px;'

    const sheet = document.createElement('div')
    sheet.style.cssText = 'background:#fff;border-radius:14px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;'

    itemList.forEach((item: string, index: number) => {
      const btn = document.createElement('button')
      btn.style.cssText = 'width:100%;padding:16px 0;border:none;background:#fff;font-size:16px;color:#333;cursor:pointer;border-bottom:1px solid #f5f5f5;'
      btn.textContent = item
      btn.onclick = () => {
        mask.remove()
        success?.({ tapIndex: index, content: item })
        complete?.()
      }
      sheet.appendChild(btn)
    })

    const cancelBtn = document.createElement('button')
    cancelBtn.style.cssText = 'width:100%;padding:16px 0;border:none;background:#fff;font-size:16px;color:#888;font-weight:600;cursor:pointer;margin-top:8px;border-radius:14px;'
    cancelBtn.textContent = '取消'
    cancelBtn.onclick = () => {
      mask.remove()
      fail?.({ errMsg: 'showActionSheet:fail cancel' })
      complete?.()
    }

    mask.appendChild(sheet)
    mask.appendChild(cancelBtn)
    document.body.appendChild(mask)
  },

  getStorageSync(key: string) {
    try {
      const val = localStorage.getItem(key)
      return val ? JSON.parse(val) : ''
    } catch {
      return localStorage.getItem(key) || ''
    }
  },

  setStorageSync(key: string, data: any) {
    localStorage.setItem(key, JSON.stringify(data))
  },

  removeStorageSync(key: string) {
    localStorage.removeItem(key)
  },

  clearStorageSync() {
    localStorage.clear()
  },

  getStorageInfoSync() {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k) keys.push(k)
    }
    return { keys, currentSize: 0, limitSize: 10240 }
  },

  request({ url, method = 'GET', data, header, success, fail, complete }: any) {
    const opts: RequestInit = {
      method,
      headers: header || {},
    }
    if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
      opts.body = typeof data === 'string' ? data : JSON.stringify(data)
      if (!opts.headers || !(opts.headers as Record<string, string>)['Content-Type']) {
        opts.headers = { ...opts.headers, 'Content-Type': 'application/json' }
      }
    }
    fetch(url, opts)
      .then(async (r) => {
        const text = await r.text()
        try {
          const json = JSON.parse(text)
          success?.({ data: json, statusCode: r.status, header: {} })
        } catch {
          success?.({ data: text, statusCode: r.status, header: {} })
        }
      })
      .catch((e) => fail?.(e))
      .finally(() => complete?.())
  },

  getSystemInfoSync() {
    return {
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      statusBarHeight: 0,
      platform: 'h5',
      safeArea: {
        top: 0,
        left: 0,
        right: window.innerWidth,
        bottom: window.innerHeight,
        width: window.innerWidth,
        height: window.innerHeight,
      },
    }
  },

  makePhoneCall({ phoneNumber }: any) {
    window.location.href = `tel:${phoneNumber}`
  },

  previewImage({ urls, current }: any) {
    console.log('previewImage:', urls, current)
  },

  chooseImage({ count = 1, success }: any) {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.multiple = count > 1
    input.style.display = 'none'
    input.onchange = (e: any) => {
      const files = Array.from(e.target.files || []) as File[]
      const tempFilePaths = files.map((f) => URL.createObjectURL(f))
      success?.({ tempFilePaths, tempFiles: files })
    }
    document.body.appendChild(input)
    input.click()
    setTimeout(() => input.remove(), 5000)
  },

  scanCode({ success }: any) {
    success?.({ result: 'mock-scan-result', scanType: 'QR_CODE', charSet: 'utf-8' })
  },

  setNavigationBarTitle({ title }: any) {
    document.title = title
  },

  setNavigationBarColor({ frontColor, backgroundColor }: any) {
    // no-op for h5 preview
  },
}

;(window as any).uni = uni

export { uni }
