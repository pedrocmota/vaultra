use tauri::WebviewWindow;

pub fn disable(window: &WebviewWindow) {
  platform::disable(window);
}

#[cfg(windows)]
mod platform {
  use tauri::WebviewWindow;
  use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2Controller, ICoreWebView2Settings3, ICoreWebView2Settings4,
    ICoreWebView2Settings5, ICoreWebView2Settings6,
  };
  use windows_core::{Interface, Result};

  pub fn disable(window: &WebviewWindow) {
    let scheduled = window.with_webview(|webview| {
      if let Err(error) = apply(&webview.controller()) {
        tracing::warn!("failed to disable WebView2 browser features: {error}");
      }
    });
    if let Err(error) = scheduled {
      tracing::warn!("failed to reach the webview: {error}");
    }
  }

  fn apply(controller: &ICoreWebView2Controller) -> Result<()> {
    unsafe {
      let settings = controller.CoreWebView2()?.Settings()?;
      settings.SetIsStatusBarEnabled(false)?;
      settings
        .cast::<ICoreWebView2Settings3>()?
        .SetAreBrowserAcceleratorKeysEnabled(false)?;
      settings
        .cast::<ICoreWebView2Settings4>()?
        .SetIsGeneralAutofillEnabled(false)?;
      settings
        .cast::<ICoreWebView2Settings5>()?
        .SetIsPinchZoomEnabled(false)?;
      settings
        .cast::<ICoreWebView2Settings6>()?
        .SetIsSwipeNavigationEnabled(false)?;
    }
    Ok(())
  }
}

#[cfg(not(windows))]
mod platform {
  use tauri::WebviewWindow;

  pub fn disable(_window: &WebviewWindow) {}
}
