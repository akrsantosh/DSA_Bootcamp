(function () {
  'use strict';

  var pagePaths = {
    Upload: '/content_upload_publishing_hub/code.html',
    Monitor: '/live_content_monitor/code.html',
    Library: '/media_library_asset_archive/code.html',
    Analytics: '/analytics_engagement_overview/code.html',
    Calendar: '/multi_platform_content_calendar/code.html',
    Preview: '/cross_platform_device_preview/code.html',
    Connections: '/channel_connections_settings/code.html',
    Mobile: '/mobile_upload_monitor_hub/code.html'
  };
  var platformNames = ['Instagram', 'Facebook', 'YouTube', 'Snapchat'];
  var selectedMedia = null;
  var mediaAssets = {};
  var picker;
  var toastTimer;

  function showMessage(message, isError) {
    var toast = document.getElementById('clipcraft-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'clipcraft-toast';
      toast.setAttribute('role', 'status');
      toast.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:1000;max-width:min(420px,calc(100vw - 40px));padding:14px 18px;border-radius:14px;color:#fff;background:#3e2548;box-shadow:0 8px 28px #1b042533;font:500 14px/1.5 Rubik,Arial,sans-serif;transition:opacity 150ms ease';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.background = isError ? '#8f1234' : '#3e2548';
    toast.style.opacity = '1';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.style.opacity = '0'; }, 4500);
  }

  function api(path, options) {
    options = options || {};
    options.headers = Object.assign({ 'Accept': 'application/json' }, options.headers || {});
    return fetch(path, options).then(function (response) {
      return response.text().then(function (text) {
        var result = {};
        try { result = text ? JSON.parse(text) : {}; } catch (_) { result = {}; }
        if (!response.ok) {
          var error = new Error(result.error || 'The request could not be completed.');
          error.status = response.status;
          error.details = result.missing || [];
          throw error;
        }
        return result;
      });
    });
  }

  function addStudioNavigation() {
    var main = document.querySelector('main');
    if (!main || document.getElementById('studio-pages')) return;
    var nav = document.createElement('details');
    nav.id = 'studio-pages';
    nav.style.cssText = 'position:relative;z-index:20;margin:12px auto 0;width:min(1240px,calc(100% - 32px));font:500 13px/1.4 Rubik,Arial,sans-serif;color:#3e2548';
    nav.innerHTML = '<summary style="cursor:pointer;width:max-content;max-width:100%;padding:8px 14px;border:1px solid #e6d3eb;border-radius:999px;background:#fff">Studio pages <span aria-hidden="true">⌄</span></summary>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;padding:12px;margin-top:8px;border:1px solid #e6d3eb;border-radius:16px;background:#fff;box-shadow:0 8px 24px #3e25481a"></div>';
    var links = nav.querySelector('div');
    Object.keys(pagePaths).forEach(function (name) {
      var link = document.createElement('a');
      link.href = pagePaths[name];
      link.textContent = name;
      link.style.cssText = 'padding:7px 12px;border-radius:999px;background:#f8edfb;color:#542075;text-decoration:none';
      links.appendChild(link);
    });
    main.parentNode.insertBefore(nav, main);
    var notice = document.createElement('p');
    notice.id = 'integration-notice';
    notice.textContent = 'Local workspace: existing reach and live-status cards are sample design data. Uploads and schedules are saved locally; social publishing and platform analytics are not enabled yet.';
    notice.style.cssText = 'margin:8px auto;width:min(1240px,calc(100% - 32px));padding:10px 14px;border:1px solid #e6d3eb;border-radius:12px;background:#fff;color:#6e5177;font:12px/1.5 Rubik,Arial,sans-serif';
    nav.parentNode.insertBefore(notice, main);
  }

  function setupNavigation() {
    var connectionsPage = window.location.pathname.indexOf('/channel_connections_settings/') === 0;
    var tablist = document.querySelector('[role="tablist"][aria-label="Studio views"]');
    if (tablist && !document.getElementById('nav-connections')) {
      var analyticsTab = document.getElementById('nav-analytics');
      if (analyticsTab) {
        var connectionsTab = analyticsTab.cloneNode(true);
        connectionsTab.id = 'nav-connections';
        connectionsTab.setAttribute('aria-selected', connectionsPage ? 'true' : 'false');
        connectionsTab.setAttribute('tabindex', connectionsPage ? '0' : '-1');
        connectionsTab.className = connectionsPage
          ? 'px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change'
          : 'px-4 py-2 rounded-full text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container font-label text-label-lg transition-colors duration-state-change ease-state-change';
        connectionsTab.querySelector('[data-design-text-token]').textContent = 'Connections';
        tablist.appendChild(connectionsTab);
      }
    }
    var navTargets = {
      'nav-upload-hub': pagePaths.Upload,
      'nav-monitor': pagePaths.Monitor,
      'nav-library': pagePaths.Library,
      'nav-analytics': pagePaths.Analytics,
      'nav-connections': pagePaths.Connections
    };
    document.addEventListener('click', function (event) {
      var button = event.target.closest('button[id^="nav-"]');
      if (button && navTargets[button.id]) {
        event.preventDefault();
        window.location.href = navTargets[button.id];
        return;
      }
      var mobile = event.target.closest('nav[aria-label="Mobile studio navigation"] button');
      if (mobile) {
        var name = mobile.textContent.trim().toLowerCase();
        var destination = name.indexOf('upload') >= 0 ? pagePaths.Upload :
          name.indexOf('monitor') >= 0 ? pagePaths.Monitor :
          name.indexOf('calendar') >= 0 ? pagePaths.Calendar : pagePaths.Analytics;
        window.location.href = destination;
      }
    }, true);
    document.querySelectorAll('a[href="#"]').forEach(function (anchor) {
      if (anchor.closest('header')) anchor.href = '/';
    });
  }

  function setupMobileControls() {
    document.querySelectorAll('button').forEach(function (button) {
      var text = button.textContent.trim().toLowerCase();
      var platform = platformNames.find(function (name) { return text.indexOf(name.toLowerCase()) >= 0; });
      if (platform && !button.hasAttribute('data-platform')) {
        button.setAttribute('data-platform', platform);
        button.setAttribute('aria-pressed', button.className.indexOf('bg-light-primary') >= 0 ? 'true' : 'false');
        button.classList.add('platform-toggle');
        button.setAttribute('data-mobile-toggle', 'true');
      }
      var formats = { meme: 'meme', voice: 'voice', yt: 'youtube', 'youtube': 'youtube', reel: 'reel' };
      if (formats[text] && !button.hasAttribute('data-format')) {
        button.setAttribute('data-format', formats[text]);
        button.classList.add('format-tab');
        button.setAttribute('data-mobile-format', 'true');
      }
    });
    document.addEventListener('click', function (event) {
      var toggle = event.target.closest('[data-mobile-toggle]');
      if (toggle) {
        var selected = toggle.getAttribute('aria-pressed') !== 'true';
        toggle.setAttribute('aria-pressed', String(selected));
        toggle.dataset.initialized = 'true';
        toggle.classList.toggle('bg-light-primary', selected);
        toggle.classList.toggle('text-light-on-primary', selected);
        toggle.classList.toggle('bg-light-surface-container-low', !selected);
      }
      var format = event.target.closest('[data-mobile-format]');
      if (format) {
        document.querySelectorAll('[data-mobile-format]').forEach(function (item) {
          var active = item === format;
          item.setAttribute('aria-selected', String(active));
          item.classList.toggle('bg-light-primary', active);
          item.classList.toggle('text-light-on-primary', active);
          item.classList.toggle('bg-light-surface-container-low', !active);
        });
      }
    }, true);
  }

  function ensurePicker() {
    if (picker) return picker;
    picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'image/*,video/*,audio/*';
    picker.hidden = true;
    picker.addEventListener('change', function () {
      if (picker.files && picker.files[0]) uploadFile(picker.files[0]);
      picker.value = '';
    });
    document.body.appendChild(picker);
    return picker;
  }

  function uploadFile(file) {
    if (file.size > 100 * 1024 * 1024) {
      showMessage('Choose a file smaller than 100 MB.', true);
      return;
    }
    var body = new FormData();
    body.append('file', file);
    showMessage('Uploading ' + file.name + '…');
    api('/api/media', { method: 'POST', body: body }).then(function (asset) {
      selectedMedia = asset;
      try { sessionStorage.setItem('clipcraft-selected-media', JSON.stringify(asset)); } catch (_) {}
      var mediaName = document.querySelector('#drop-title');
      if (mediaName && !mediaName.value.trim()) mediaName.value = file.name;
      var image = document.querySelector('[data-staged-media-preview], img[alt="Staged content preview"], img[alt="Staged meme"]');
      if (image && asset.contentType.indexOf('image/') === 0) image.src = asset.url;
      showMessage('Media added to your library and ready to use.');
      renderMediaSelection();
      renderMediaLibrary();
    }).catch(function (error) {
      showMessage(error.message, true);
    });
  }

  function renderMediaSelection() {
    if (!selectedMedia) return;
    var main = document.querySelector('main');
    if (!main) return;
    var status = document.getElementById('selected-media-status');
    if (!status) {
      status = document.createElement('p');
      status.id = 'selected-media-status';
      status.style.cssText = 'margin:8px 0;color:#6e5177;font:500 12px/1.5 "Geist Mono",monospace';
      var title = document.getElementById('drop-title');
      (title && title.parentNode ? title.parentNode : main).appendChild(status);
    }
    status.textContent = 'Selected media: ' + selectedMedia.name + ' (' + Math.ceil(selectedMedia.size / 1024) + ' KB)';
  }

  function setupMediaPicker() {
    var uploadButton = document.createElement('button');
    uploadButton.type = 'button';
    uploadButton.textContent = 'Add media';
    uploadButton.setAttribute('data-action', 'pick-media');
    uploadButton.style.cssText = 'cursor:pointer;padding:8px 14px;border:1px solid #c3a2cd;border-radius:999px;background:#fff;color:#542075;font:600 13px Rubik,Arial,sans-serif';
    var nav = document.getElementById('studio-pages');
    if (nav) nav.querySelector('summary').appendChild(uploadButton);
    document.addEventListener('click', function (event) {
      if (event.target.closest('[data-action="pick-media"]')) {
        event.preventDefault();
        ensurePicker().click();
        return;
      }
      var affordance = event.target.closest('button');
      if (affordance && /add media|upload asset|choose (a )?file|replace media|browse files/i.test(affordance.textContent)) {
        event.preventDefault();
        ensurePicker().click();
      }
    }, true);
    var main = document.querySelector('main');
    if (main) {
      main.addEventListener('dragover', function (event) { event.preventDefault(); });
      main.addEventListener('drop', function (event) {
        event.preventDefault();
        if (event.dataTransfer && event.dataTransfer.files[0]) uploadFile(event.dataTransfer.files[0]);
      });
    }
    try {
      var saved = sessionStorage.getItem('clipcraft-selected-media');
      if (saved) {
        selectedMedia = JSON.parse(saved);
        renderMediaSelection();
      }
    } catch (_) {}
  }

  function selectedChannels() {
    var selected = Array.prototype.slice.call(document.querySelectorAll('[data-platform][aria-pressed="true"]'));
    var names = selected.map(function (button) {
      return button.getAttribute('data-platform');
    }).filter(Boolean);
    return Array.from(new Set(names));
  }

  function selectedFormat() {
    var active = document.querySelector('[data-format][aria-selected="true"]') ||
      document.querySelector('[data-format].bg-light-primary') ||
      document.querySelector('[data-format].format-tab');
    return active ? active.getAttribute('data-format') : 'meme';
  }

  function makePost(action) {
    var channels = selectedChannels();
    if (!channels.length) {
      showMessage('Select at least one channel before saving this drop.', true);
      return;
    }
    var title = document.getElementById('drop-title');
    var scheduleInput = document.getElementById('clipcraft-scheduled-at');
    var schedule = scheduleInput && scheduleInput.value ? new Date(scheduleInput.value) : null;
    if (action === 'schedule' && (!schedule || isNaN(schedule.getTime()) || schedule <= new Date())) {
      showMessage('Choose a future date and time before scheduling.', true);
      return;
    }
    var payload = {
      title: title && title.value.trim() ? title.value.trim() : selectedMedia ? selectedMedia.name : 'New creator drop',
      caption: title ? title.value.trim() : '',
      format: selectedFormat(),
      channels: channels,
      mediaId: selectedMedia ? selectedMedia.id : '',
      action: action,
      scheduledAt: action === 'schedule' ? schedule.toISOString() : undefined
    };
    api('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (item) {
      showMessage(action === 'schedule'
        ? 'Saved to your local schedule for ' + new Date(item.scheduledAt).toLocaleString() + '. It will not publish until platform publishing is configured.'
        : 'Draft saved in this browser’s ClipCraft workspace.');
      renderPosts([item]);
    }).catch(function (error) {
      showMessage(error.message, true);
    });
  }

  function setupComposer() {
    var scheduleButton = document.getElementById('schedule-btn');
    if (scheduleButton && !document.getElementById('clipcraft-scheduled-at')) {
      var label = document.createElement('label');
      label.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin:12px 0;color:#6e5177;font:500 12px Rubik,Arial,sans-serif';
      label.textContent = 'Schedule date & time';
      var input = document.createElement('input');
      input.type = 'datetime-local';
      input.id = 'clipcraft-scheduled-at';
      var date = new Date();
      date.setHours(18, 0, 0, 0);
      if (date <= new Date()) date.setDate(date.getDate() + 1);
      input.value = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      input.style.cssText = 'max-width:260px;padding:8px 10px;border:1px solid #c3a2cd;border-radius:10px;background:#fff;color:#3e2548;font:14px Rubik,Arial,sans-serif';
      label.appendChild(input);
      scheduleButton.parentNode.parentNode.insertBefore(label, scheduleButton.parentNode);
    }
    document.addEventListener('click', function (event) {
      var button = event.target.closest('#publish-now-btn, #schedule-btn, button[data-action="publish"], button[data-action="schedule"], button');
      if (!button) return;
      var text = button.textContent.trim().toLowerCase();
      var isSchedule = button.id === 'schedule-btn' || button.dataset.action === 'schedule';
      var isPublish = button.id === 'publish-now-btn' || button.dataset.action === 'publish' || text.indexOf('publish to ') === 0;
      if (!isSchedule && !isPublish) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      makePost(isSchedule ? 'schedule' : 'publish');
    }, true);
  }

  function renderPosts(items) {
    var main = document.querySelector('main');
    if (!main || !items.length) return;
    var section = document.getElementById('local-posts');
    if (!section) {
      section = document.createElement('section');
      section.id = 'local-posts';
      section.style.cssText = 'margin:16px auto;width:min(1240px,100%);padding:16px;border:1px solid #e6d3eb;border-radius:18px;background:#fff;color:#3e2548;font:14px/1.5 Rubik,Arial,sans-serif';
      section.innerHTML = '<h2 style="margin:0 0 10px;font:700 18px/1.3 \'Plus Jakarta Sans\',Arial,sans-serif">Local drafts &amp; schedule</h2><div data-post-list></div>';
      main.appendChild(section);
    }
    var list = section.querySelector('[data-post-list]');
    items.forEach(function (item) {
      if (list.querySelector('[data-post-id="' + item.id + '"]')) return;
      var row = document.createElement('article');
      row.setAttribute('data-post-id', item.id);
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid #f1e7f4';
      var text = document.createElement('span');
      text.textContent = item.title + ' · ' + item.status + (item.scheduledAt ? ' · ' + new Date(item.scheduledAt).toLocaleString() : '') + ' · ' + item.channels.join(', ');
      row.appendChild(text);
      if (item.status === 'draft' || item.status === 'scheduled') {
        var remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.style.cssText = 'cursor:pointer;border:0;background:transparent;color:#8f1234;font:600 12px Rubik,Arial,sans-serif';
        remove.addEventListener('click', function () {
          api('/api/posts/' + encodeURIComponent(item.id), { method: 'DELETE' }).then(function () {
            row.remove();
            showMessage('Removed from your local schedule.');
          }).catch(function (error) { showMessage(error.message, true); });
        });
        row.appendChild(remove);
      }
      list.prepend(row);
    });
  }

  function loadPosts() {
    api('/api/posts').then(function (items) {
      if (window.location.pathname.indexOf('/content_upload_publishing_hub/') === 0) renderPosts(items);
    }).catch(function (error) {
      showMessage(error.message + ' Start the Go server to save drafts and media.', true);
    });
  }

  function renderConnections() {
    var previousPanel = document.getElementById('oauth-connections');
    var channelSection = previousPanel || document.querySelector('section[aria-label="Connected social platforms"]');
    if (!channelSection) return;
    var panel = document.createElement('section');
    panel.id = 'oauth-connections';
    panel.setAttribute('aria-label', 'Social account connections');
    panel.className = channelSection.className;
    panel.innerHTML = '<header style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><h2 style="margin:0;font:700 20px/1.3 \'Plus Jakarta Sans\',Arial,sans-serif">Social account connections</h2><span data-connection-count style="color:#6e5177;font-size:13px">Loading connections…</span></header><p style="margin:0;color:#6e5177">Connect or disconnect Instagram, Facebook, Snapchat, and YouTube using their secure authorization pages. Tokens are encrypted before they are saved.</p><p style="margin:0;color:#6e5177;font-size:12px">Instagram and Facebook share your Meta app configuration. Add each platform’s OAuth app credentials to the server environment to enable its Connect button.</p><div data-connection-list style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px" role="list" aria-label="Social account connection status">Loading connection status…</div>';
    channelSection.replaceWith(panel);
    api('/api/platforms').then(function (platforms) {
      var list = panel.querySelector('[data-connection-list]');
      var count = panel.querySelector('[data-connection-count]');
      var connectedCount = platforms.filter(function (platform) { return platform.connected; }).length;
      count.textContent = connectedCount + ' of ' + platforms.length + ' connected';
      list.textContent = '';
      platforms.forEach(function (platform) {
        var card = document.createElement('article');
        card.setAttribute('role', 'listitem');
        card.style.cssText = 'padding:16px;border:1px solid #e6d3eb;border-radius:14px;background:#fff';
        var title = document.createElement('strong');
        var labels = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', snapchat: 'Snapchat' };
        title.textContent = labels[platform.name] || platform.name;
        title.style.cssText = 'display:block;font:700 16px/1.4 "Plus Jakarta Sans",Arial,sans-serif';
        var status = document.createElement('p');
        status.style.cssText = 'margin:6px 0 12px;color:#6e5177;font-size:13px';
        status.textContent = platform.connected ? 'Connected' : platform.ready ? 'Not connected' : 'Setup required';
        var button = document.createElement('button');
        button.type = 'button';
        button.textContent = platform.connected ? 'Disconnect' : platform.ready ? 'Connect account' : 'Setup required';
        button.disabled = !platform.connected && !platform.ready;
        button.style.cssText = 'padding:8px 12px;border:0;border-radius:999px;background:' + (button.disabled ? '#eee5f0' : '#7f2cca') + ';color:' + (button.disabled ? '#6e5177' : '#fff') + ';font:600 12px Rubik,Arial,sans-serif;cursor:' + (button.disabled ? 'not-allowed' : 'pointer');
        button.addEventListener('click', function () {
          if (platform.connected) {
            api('/api/platforms/' + platform.name + '/disconnect', { method: 'POST' }).then(function () {
              renderConnections();
              updatePlatformStatus();
            }).catch(function (error) { showMessage(error.message, true); });
          } else {
            window.location.href = '/api/platforms/' + platform.name + '/connect';
          }
        });
        card.appendChild(title);
        card.appendChild(status);
        card.appendChild(button);
        if (!platform.ready && platform.missing.length) {
          var missing = document.createElement('small');
          missing.textContent = 'Configure on the server: ' + platform.missing.join(', ');
          missing.style.cssText = 'display:block;margin-top:8px;color:#6e5177;overflow-wrap:anywhere';
          card.appendChild(missing);
        }
        list.appendChild(card);
      });
    }).catch(function (error) {
      panel.querySelector('[data-connection-list]').textContent = error.message + ' Restart the Go server and reload this page.';
    });
  }

  function updatePlatformStatus() {
    api('/api/platforms').then(function (platforms) {
      var connected = {};
      var count = 0;
      platforms.forEach(function (platform) {
        connected[platform.name.toLowerCase()] = platform.connected;
        if (platform.connected) count += 1;
      });
      document.querySelectorAll('span').forEach(function (span) {
        var text = span.textContent.trim();
        if (/^\d+ channels synced$/i.test(text)) span.textContent = count + ' channels connected';
        if (/^\d+ synced$/i.test(text)) span.textContent = count + ' synced';
        if (/^\d+ of 4 linked$/i.test(text)) span.textContent = count + ' of 4 linked';
      });
      document.querySelectorAll('[role="status"][aria-label]').forEach(function (status) {
        var label = status.getAttribute('aria-label') || '';
        var match = label.match(/^(Instagram|Facebook|YouTube|Snapchat) connected$/i);
        if (!match) return;
        var name = match[1].toLowerCase();
        status.setAttribute('aria-label', match[1] + (connected[name] ? ' connected' : ' not connected'));
        status.classList.toggle('bg-success', connected[name]);
        status.classList.toggle('bg-light-outline-variant', !connected[name]);
      });
      document.querySelectorAll('h3').forEach(function (heading) {
        var name = heading.textContent.trim().replace(/ page$/i, '').toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(connected, name)) return;
        var card = heading.closest('div.p-gutter-md') || heading.parentElement;
        var status = card.querySelector('[role="status"]');
        if (status && /^(connected|not connected)$/i.test(status.textContent.trim())) {
          status.textContent = connected[name] ? 'Connected' : 'Not connected';
          status.classList.toggle('bg-success-container', connected[name]);
          status.classList.toggle('text-on-success-container', connected[name]);
          status.classList.toggle('bg-light-surface-container', !connected[name]);
          status.classList.toggle('text-light-on-surface-variant', !connected[name]);
        }
        card.querySelectorAll('p').forEach(function (paragraph) {
          if (/synced|refreshing/i.test(paragraph.textContent)) {
            paragraph.textContent = connected[name] ? 'Connected with OAuth' : 'Not connected';
          }
        });
      });
    }).catch(function (error) {
      showMessage(error.message, true);
    });
  }

  function renderMediaLibrary() {
    if (window.location.pathname.indexOf('/media_library_asset_archive/') !== 0) return;
    document.querySelectorAll('.lib-card:not([data-local-asset])').forEach(function (card) {
      card.hidden = true;
    });
    var demoCount = document.querySelector('.lib-filter[data-fmt="all"] span');
    if (demoCount) demoCount.textContent = 'All (local)';
    var grid = document.querySelector('.lib-card') && document.querySelector('.lib-card').parentElement;
    if (!grid) return;
    grid.setAttribute('data-local-media-grid', 'true');
    var heading = document.querySelector('h1');
    if (heading) {
      var description = heading.parentElement.querySelector('p');
      if (description) description.textContent = 'Browse your saved uploads, filter by media type, preview assets, and send them to the upload composer.';
    }
    var upload = Array.prototype.find.call(document.querySelectorAll('main button'), function (button) {
      return /upload asset/i.test(button.textContent);
    });
    if (upload) upload.setAttribute('data-action', 'pick-media');

    function renderAssets(assets) {
      mediaAssets = {};
      assets.forEach(function (asset) { mediaAssets[asset.id] = asset; });
      grid.querySelectorAll('[data-local-asset]').forEach(function (card) { card.remove(); });
      if (!assets.length) {
        var empty = document.createElement('p');
        empty.setAttribute('data-local-asset', 'empty');
        empty.textContent = 'No uploaded media yet. Choose “Upload asset” to add an image, video, or audio file to your library.';
        empty.style.cssText = 'grid-column:1/-1;padding:24px;border:1px dashed #c3a2cd;border-radius:14px;background:#fff;color:#6e5177;text-align:center';
        grid.appendChild(empty);
      }
      assets.forEach(function (asset) {
        var kind = asset.contentType.indexOf('image/') === 0 ? 'meme' :
          asset.contentType.indexOf('video/') === 0 ? 'reel' : 'voice';
        var card = document.createElement('article');
        card.className = 'lib-card clipcraft-media-card p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-col justify-between gap-gutter-md';
        card.setAttribute('data-local-asset', asset.id);
        card.setAttribute('data-fmt', kind);
        card.style.cssText = 'min-width:0';
        var preview;
        if (kind === 'meme') {
          preview = document.createElement('img');
          preview.src = '/media/' + encodeURIComponent(asset.id);
          preview.alt = asset.name;
          preview.loading = 'lazy';
          preview.style.cssText = 'width:100%;height:176px;border-radius:12px;object-fit:cover;background:#f8edfb';
        } else {
          preview = document.createElement(kind === 'youtube' ? 'video' : 'audio');
          preview.src = '/media/' + encodeURIComponent(asset.id);
          preview.controls = true;
          preview.preload = 'metadata';
          preview.style.cssText = 'width:100%;min-height:64px;border-radius:12px;background:#f8edfb';
        }
        var name = document.createElement('h2');
        name.textContent = asset.name;
        name.title = asset.name;
        name.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 14px/1.4 "Plus Jakarta Sans",Arial,sans-serif';
        var meta = document.createElement('p');
        meta.textContent = asset.contentType + ' · ' + formatBytes(asset.size);
        meta.style.cssText = 'margin-top:5px;color:#6e5177;font:12px/1.5 "Geist Mono",monospace';
        var actions = document.createElement('div');
        actions.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px';
        var use = document.createElement('button');
        use.type = 'button';
        use.textContent = 'Use in upload';
        use.dataset.useMedia = asset.id;
        use.style.cssText = 'padding:8px 12px;border:0;border-radius:999px;background:#7f2cca;color:#fff;font:600 12px Rubik,Arial,sans-serif;cursor:pointer';
        var remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Delete';
        remove.dataset.deleteMedia = asset.id;
        remove.style.cssText = 'padding:8px 12px;border:1px solid #e6d3eb;border-radius:999px;background:#fff;color:#8f1234;font:600 12px Rubik,Arial,sans-serif;cursor:pointer';
        actions.appendChild(use);
        actions.appendChild(remove);
        card.appendChild(preview);
        card.appendChild(name);
        card.appendChild(meta);
        card.appendChild(actions);
        grid.appendChild(card);
      });
      applyLibraryFilters();
    }

    api('/api/media').then(renderAssets).catch(function (error) {
      showMessage(error.message, true);
    });
  }

  function formatBytes(size) {
    if (size < 1024) return size + ' B';
    if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB';
    return (size / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function applyLibraryFilters() {
    var activeButton = document.querySelector('.lib-filter.bg-light-primary');
    var format = activeButton ? activeButton.getAttribute('data-fmt') : 'all';
    var search = document.getElementById('lib-search');
    var query = search ? search.value.trim().toLowerCase() : '';
    document.querySelectorAll('[data-local-asset]').forEach(function (card) {
      if (card.getAttribute('data-local-asset') === 'empty') return;
      var matchesFormat = format === 'all' || card.getAttribute('data-fmt') === format;
      var matchesQuery = !query || card.textContent.toLowerCase().indexOf(query) !== -1;
      card.hidden = !matchesFormat || !matchesQuery;
    });
  }

  function setupLibraryActions() {
    if (window.location.pathname.indexOf('/media_library_asset_archive/') !== 0) return;
    document.addEventListener('click', function (event) {
      var filter = event.target.closest('.lib-filter');
      if (filter) {
        window.setTimeout(applyLibraryFilters, 0);
        return;
      }
      var use = event.target.closest('[data-use-media]');
      if (use) {
        var asset = mediaAssets[use.dataset.useMedia];
        if (!asset) {
          showMessage('This media asset is no longer available. Refresh the library and try again.', true);
          return;
        }
        try { sessionStorage.setItem('clipcraft-selected-media', JSON.stringify(asset)); } catch (_) {}
        window.location.href = pagePaths.Upload;
        return;
      }
      var remove = event.target.closest('[data-delete-media]');
      if (remove) {
        var id = remove.dataset.deleteMedia;
        if (!window.confirm('Delete this uploaded media file? This cannot be undone.')) return;
        api('/api/media/' + encodeURIComponent(id), { method: 'DELETE' }).then(function () {
          var card = remove.closest('[data-local-asset]');
          if (card) card.remove();
          delete mediaAssets[id];
          showMessage('Media deleted from your library.');
          applyLibraryFilters();
        }).catch(function (error) { showMessage(error.message, true); });
      }
    }, true);
    var search = document.getElementById('lib-search');
    if (search) search.addEventListener('input', applyLibraryFilters);
  }

  function renderMonitor() {
    if (window.location.pathname.indexOf('/live_content_monitor/') !== 0) return;
    var feed = document.querySelector('[aria-label="Publishing status feed"]');
    if (!feed) return;
    feed.querySelectorAll('.mon-card').forEach(function (card) { card.remove(); });
    var title = feed.querySelector('h2');
    if (title) title.textContent = 'Saved drops';
    var intro = document.querySelector('main h1');
    if (intro && intro.parentElement.querySelector('p')) {
      intro.parentElement.querySelector('p').textContent = 'Review drafts and scheduled drops saved in this workspace. Live platform status appears after approved publishing and analytics integrations are configured.';
    }
    var badge = document.querySelector('main [role="status"] span:last-child');
    if (badge) badge.textContent = 'Local workspace';
    var aside = document.querySelector('main aside[aria-label="Live audience activity"]');
    if (aside) {
      aside.innerHTML = '';
      var notice = document.createElement('p');
      notice.textContent = 'Live reactions are unavailable until platform accounts and analytics permissions are connected.';
      notice.style.cssText = 'padding:16px;border-radius:12px;background:#fff;color:#6e5177';
      aside.appendChild(notice);
    }
    var filters = document.querySelectorAll('.mon-filter');
    var activeFilter = 'all';
    var refreshLabel = document.querySelector('main [aria-label="Monitor filters"] span');
    if (refreshLabel) refreshLabel.textContent = 'Local queue · refreshes every 30 seconds';
    filters.forEach(function (button) {
      var key = button.getAttribute('data-status');
      if (key === 'all') button.querySelector('span').textContent = 'All saved';
      else if (key === 'Live') {
        button.dataset.status = 'scheduled';
        button.querySelector('span').textContent = 'Scheduled';
      } else if (key === 'Processing') {
        button.dataset.status = 'draft';
        button.querySelector('span').textContent = 'Drafts';
      } else {
        button.hidden = true;
      }
    });
    function render(items) {
      feed.querySelectorAll('[data-local-post]').forEach(function (card) { card.remove(); });
      var empty = feed.querySelector('[data-monitor-empty]');
      if (empty) empty.remove();
      if (!items.length) {
        var message = document.createElement('p');
        message.dataset.monitorEmpty = 'true';
        message.textContent = 'No drafts or scheduled drops yet. Create one in Upload Hub to see it here.';
        message.style.cssText = 'padding:20px;border:1px dashed #c3a2cd;border-radius:14px;background:#fff;color:#6e5177';
        feed.appendChild(message);
      }
      items.forEach(function (item) {
        var status = item.status === 'scheduled' ? 'scheduled' : 'draft';
        var card = document.createElement('article');
        card.dataset.localPost = item.id;
        card.dataset.status = status;
        card.className = 'p-gutter-lg rounded-lg bg-light-surface-container-low border border-light-outline-variant';
        card.style.cssText = 'display:flex;flex-direction:column;gap:12px';
        var heading = document.createElement('h3');
        heading.textContent = item.title;
        heading.style.cssText = 'font:700 18px/1.4 "Plus Jakarta Sans",Arial,sans-serif';
        var detail = document.createElement('p');
        detail.textContent = (item.format || 'Content') + ' · ' + item.channels.join(', ') +
          (item.scheduledAt ? ' · ' + new Date(item.scheduledAt).toLocaleString() : ' · Saved as draft');
        detail.style.cssText = 'color:#6e5177;font-size:13px';
        var state = document.createElement('span');
        state.textContent = status === 'scheduled' ? 'Scheduled locally' : 'Draft';
        state.style.cssText = 'align-self:flex-start;padding:4px 10px;border-radius:999px;background:#f8edfb;color:#542075;font:600 12px Rubik,Arial,sans-serif';
        var remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove from queue';
        remove.style.cssText = 'align-self:flex-start;padding:7px 11px;border:1px solid #e6d3eb;border-radius:999px;background:#fff;color:#8f1234;font:600 12px Rubik,Arial,sans-serif;cursor:pointer';
        remove.addEventListener('click', function () {
          api('/api/posts/' + encodeURIComponent(item.id), { method: 'DELETE' }).then(function () {
            card.remove();
            if (!feed.querySelector('[data-local-post]')) render([]);
            showMessage('Removed from your saved drops.');
          }).catch(function (error) { showMessage(error.message, true); });
        });
        card.appendChild(heading);
        card.appendChild(detail);
        card.appendChild(state);
        card.appendChild(remove);
        feed.appendChild(card);
      });
      function applyMonitorFilter() {
        feed.querySelectorAll('[data-local-post]').forEach(function (card) {
          card.hidden = activeFilter !== 'all' && card.dataset.status !== activeFilter;
        });
      }
      applyMonitorFilter();
    }
    filters.forEach(function (button) {
      button.addEventListener('click', function () {
        activeFilter = button.getAttribute('data-status') || 'all';
        window.setTimeout(function () {
          feed.querySelectorAll('[data-local-post]').forEach(function (card) {
            card.hidden = activeFilter !== 'all' && card.dataset.status !== activeFilter;
          });
        }, 0);
      });
    });
    function refreshMonitor() {
      api('/api/posts').then(render).catch(function (error) { showMessage(error.message, true); });
    }
    refreshMonitor();
    window.setInterval(refreshMonitor, 30000);
  }

  function renderAnalytics() {
    if (window.location.pathname.indexOf('/analytics_engagement_overview/') !== 0) return;
    var main = document.querySelector('main');
    if (!main) return;
    var sections = Array.prototype.slice.call(main.children);
    var header = sections[0];
    sections.slice(1).forEach(function (section) { section.hidden = true; });
    var title = header && header.querySelector('h1');
    if (title) title.textContent = 'Workspace analytics';
    var description = header && header.querySelector('p');
    if (description) description.textContent = 'See activity from this local workspace. Reach, views, and engagement are not available until platform analytics access is connected.';
    var rangeButtons = document.querySelectorAll('.range-btn');
    rangeButtons.forEach(function (button) {
      button.querySelector('span').textContent = button.dataset.range.replace('d', ' days');
      button.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopImmediatePropagation();
        rangeButtons.forEach(function (candidate) {
          candidate.className = 'range-btn px-3.5 py-1.5 rounded-full text-light-on-surface-variant hover:bg-light-surface-container font-label text-label-md transition-colors duration-state-change ease-state-change';
        });
        button.className = 'range-btn px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md transition-colors duration-state-change ease-state-change';
        refresh();
      }, true);
    });
    var reportButton = document.getElementById('export-report-btn');
    if (reportButton) {
      reportButton.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopImmediatePropagation();
        exportWorkspaceReport();
      }, true);
    }
    var panel = document.createElement('section');
    panel.id = 'workspace-analytics';
    panel.style.cssText = 'display:flex;flex-direction:column;gap:18px;padding:20px;border:1px solid #e6d3eb;border-radius:22px;background:#fff;color:#3e2548';
    var note = document.createElement('p');
    note.textContent = 'Workspace activity only — these counts are based on files and saved posts in this app, not social-platform reach or engagement.';
    note.style.cssText = 'padding:11px 14px;border:1px solid #e6d3eb;border-radius:12px;background:#fff8e9;color:#6e5177;font:13px/1.5 Rubik,Arial,sans-serif';
    panel.appendChild(note);
    var cards = document.createElement('div');
    cards.dataset.workspaceMetrics = 'true';
    cards.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px';
    panel.appendChild(cards);
    var chart = document.createElement('div');
    chart.dataset.workspaceChart = 'true';
    chart.style.cssText = 'padding:18px;border:1px solid #f1e7f4;border-radius:16px';
    panel.appendChild(chart);
    var recent = document.createElement('div');
    recent.dataset.workspaceRecent = 'true';
    recent.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    panel.appendChild(recent);
    main.appendChild(panel);
    var currentPosts = [];
    var currentAssets = [];
    function refresh() {
      Promise.all([api('/api/posts'), api('/api/media')]).then(function (results) {
        var days = Number((document.querySelector('.range-btn.bg-light-primary') || {}).dataset && document.querySelector('.range-btn.bg-light-primary').dataset.range.replace('d', '')) || 7;
        var since = Date.now() - days * 24 * 60 * 60 * 1000;
        currentPosts = results[0].filter(function (item) { return new Date(item.createdAt).getTime() >= since; });
        currentAssets = results[1].filter(function (item) { return new Date(item.createdAt).getTime() >= since; });
        var totalBytes = currentAssets.reduce(function (sum, asset) { return sum + asset.size; }, 0);
        var draftCount = currentPosts.filter(function (item) { return item.status === 'draft'; }).length;
        var scheduledCount = currentPosts.filter(function (item) { return item.status === 'scheduled'; }).length;
        var stats = [
          ['Media uploaded', currentAssets.length],
          ['Storage used', formatBytes(totalBytes)],
          ['Drafts saved', draftCount],
          ['Scheduled locally', scheduledCount]
        ];
        cards.textContent = '';
        stats.forEach(function (entry) {
          var card = document.createElement('article');
          card.style.cssText = 'padding:16px;border:1px solid #f1e7f4;border-radius:14px;background:#fff';
          var label = document.createElement('p');
          label.textContent = entry[0];
          label.style.cssText = 'color:#6e5177;font-size:13px';
          var value = document.createElement('strong');
          value.textContent = String(entry[1]);
          value.style.cssText = 'display:block;margin-top:8px;font:800 25px/1.2 "Plus Jakarta Sans",Arial,sans-serif';
          card.appendChild(label);
          card.appendChild(value);
          cards.appendChild(card);
        });
        renderWorkspaceChart(currentPosts);
        renderWorkspaceRecent(currentPosts, currentAssets);
      }).catch(function (error) {
        showMessage(error.message, true);
      });
    }
    function renderWorkspaceChart(posts) {
      chart.textContent = '';
      var title = document.createElement('h2');
      title.textContent = 'Saved drops by channel';
      title.style.cssText = 'margin-bottom:5px;font:700 18px/1.4 "Plus Jakarta Sans",Arial,sans-serif';
      var helper = document.createElement('p');
      helper.textContent = 'Number of drafts and locally scheduled posts in the selected period.';
      helper.style.cssText = 'margin-bottom:18px;color:#6e5177;font-size:12px';
      chart.appendChild(title);
      chart.appendChild(helper);
      var channels = [
        { id: 'instagram', label: 'Instagram' },
        { id: 'youtube', label: 'YouTube' },
        { id: 'snapchat', label: 'Snapchat' },
        { id: 'facebook', label: 'Facebook' }
      ];
      var counts = {};
      channels.forEach(function (channel) {
        counts[channel.id] = posts.filter(function (item) { return item.channels.indexOf(channel.id) >= 0; }).length;
      });
      var max = Math.max(1, ...channels.map(function (channel) { return counts[channel.id]; }));
      channels.forEach(function (channel) {
        var row = document.createElement('div');
        row.style.cssText = 'display:grid;grid-template-columns:90px 1fr 30px;align-items:center;gap:10px;margin:10px 0';
        var label = document.createElement('span');
        label.textContent = channel.label;
        var track = document.createElement('div');
        track.style.cssText = 'height:12px;border-radius:999px;background:#f6eff8;overflow:hidden';
        var bar = document.createElement('div');
        bar.style.cssText = 'height:100%;width:' + (counts[channel.id] / max * 100) + '%;min-width:' + (counts[channel.id] ? '4px' : '0') + ';border-radius:999px;background:#7f2cca';
        track.appendChild(bar);
        var value = document.createElement('strong');
        value.textContent = String(counts[channel.id]);
        row.appendChild(label);
        row.appendChild(track);
        row.appendChild(value);
        chart.appendChild(row);
      });
    }
    function renderWorkspaceRecent(posts, assets) {
      recent.textContent = '';
      var title = document.createElement('h2');
      title.textContent = 'Recent workspace activity';
      title.style.cssText = 'font:700 18px/1.4 "Plus Jakarta Sans",Arial,sans-serif';
      recent.appendChild(title);
      var events = posts.map(function (item) {
        return { label: item.title + ' · ' + item.status, date: item.createdAt };
      }).concat(assets.map(function (asset) {
        return { label: asset.name + ' · uploaded', date: asset.createdAt };
      })).sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).slice(0, 8);
      if (!events.length) {
        var empty = document.createElement('p');
        empty.textContent = 'No workspace activity in this period yet. Upload media or save a draft to start tracking local activity.';
        empty.style.cssText = 'padding:14px;border-radius:12px;background:#f8edfb;color:#6e5177';
        recent.appendChild(empty);
        return;
      }
      events.forEach(function (entry) {
        var row = document.createElement('p');
        row.textContent = entry.label + ' · ' + new Date(entry.date).toLocaleString();
        row.style.cssText = 'padding:10px 12px;border-bottom:1px solid #f1e7f4;font-size:13px';
        recent.appendChild(row);
      });
    }
    function exportWorkspaceReport() {
      var rows = [['type', 'title', 'format', 'status', 'channels', 'created_at', 'scheduled_at', 'size_bytes']];
      currentPosts.forEach(function (item) {
        rows.push(['post', item.title, item.format || '', item.status, item.channels.join('|'), item.createdAt, item.scheduledAt || '', '']);
      });
      currentAssets.forEach(function (asset) {
        rows.push(['media', asset.name, asset.contentType, '', '', asset.createdAt, '', asset.size]);
      });
      var csv = rows.map(function (row) {
        return row.map(function (value) {
          return '"' + String(value).replace(/"/g, '""') + '"';
        }).join(',');
      }).join('\r\n');
      var objectURL = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      var link = document.createElement('a');
      link.href = objectURL;
      link.download = 'clipcraft-workspace-activity.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(objectURL); }, 1000);
    }
    refresh();
  }

  function saveSettings() {
    var button = document.getElementById('save-settings-btn');
    if (!button) return;
    button.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopImmediatePropagation();
      var tags = document.getElementById('default-tags');
      var automations = document.querySelectorAll('input[type="checkbox"]');
      api('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          defaultTags: tags ? tags.value : '',
          autoWaveforms: automations[0] ? automations[0].checked : false,
          crossPost: automations[1] ? automations[1].checked : false
        })
      }).then(function () {
        showMessage('Preferences saved to the local workspace.');
      }).catch(function (error) {
        showMessage(error.message, true);
      });
    }, true);
  }

  function loadSettings() {
    if (!document.getElementById('default-tags')) return;
    api('/api/settings').then(function (settings) {
      var tags = document.getElementById('default-tags');
      var automations = document.querySelectorAll('input[type="checkbox"]');
      if (tags && typeof settings.defaultTags === 'string') tags.value = settings.defaultTags;
      if (automations[0] && typeof settings.autoWaveforms === 'boolean') automations[0].checked = settings.autoWaveforms;
      if (automations[1] && typeof settings.crossPost === 'boolean') automations[1].checked = settings.crossPost;
    }).catch(function (error) {
      showMessage(error.message, true);
    });
  }

  function showConnectionResult() {
    var result = new URLSearchParams(window.location.search).get('connection');
    if (result === 'connected') showMessage('Platform account connected securely.');
    if (result === 'cancelled') showMessage('Platform connection was cancelled.', true);
  }

  function updateSelectedMediaPreview() {
    if (!selectedMedia) return;
    var title = document.getElementById('drop-title');
    if (title && selectedMedia.name) title.value = selectedMedia.name;
    var fileName = document.getElementById('staged-file-name');
    if (fileName) fileName.textContent = selectedMedia.name;
    var fileMeta = document.getElementById('staged-file-meta');
    if (fileMeta) {
      var extension = selectedMedia.name.match(/\.([^.]+)$/);
      fileMeta.textContent = formatBytes(selectedMedia.size) + ' · ' + (extension ? extension[1].toUpperCase() : selectedMedia.contentType);
    }
    var hint = document.getElementById('staged-file-hint');
    if (hint) hint.textContent = 'Selected from your media library. Save as a draft or schedule locally.';
    var image = document.querySelector('[data-staged-media-preview], img[alt="Staged content preview"], img[alt="Staged meme"]');
    if (image) {
      var isImage = selectedMedia.contentType && selectedMedia.contentType.indexOf('image/') === 0;
      image.hidden = !isImage;
      if (isImage) {
        image.src = '/media/' + encodeURIComponent(selectedMedia.id);
        image.alt = selectedMedia.name;
      }
    }
    renderMediaSelection();
  }

  addStudioNavigation();
  setupNavigation();
  setupMobileControls();
  setupMediaPicker();
  setupComposer();
  saveSettings();
  renderConnections();
  loadPosts();
  renderMonitor();
  updatePlatformStatus();
  renderMediaLibrary();
  setupLibraryActions();
  if (window.location.pathname.indexOf('/content_upload_publishing_hub/') === 0) updateSelectedMediaPreview();
  renderAnalytics();
  loadSettings();
  showConnectionResult();
})();
