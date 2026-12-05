import { Language } from '../types/editor';

export interface TranslationDictionary {
  brandName: string;
  devBadge: string;
  localCpuBadge: string;
  nav: {
    editor: string;
    library: string;
    projects: string;
    performance: string;
    guide: string;
    newProject: string;
    exportVideo: string;
    saveProject: string;
    savedToast: string;
    autoBackupLabel: string;
    landscapeBtn: string;
    languageLabel: string;
  };
  newProjectModal: {
    title: string;
    desc: string;
    nameLabel: string;
    defaultName: string;
    saveAndNew: string;
    discardAndNew: string;
    cancel: string;
  };
  mobileTabs: {
    media: string;
    timeline: string;
    edit: string;
    cpu: string;
    guide: string;
  };
  library: {
    title: string;
    importMedia: string;
    importAudio: string;
    directAddNote: string;
    importHint: string;
    tabFootage: string;
    tabMusic: string;
    tabText: string;
    tabStickers: string;
    tabProjects: string;
    recordVoice: string;
    stopVoice: string;
    recording: string;
    micDenied: string;
    addToTimeline: string;
    addAsPip: string;
    bgmSection: string;
    sfxSection: string;
    textPresets: string;
    stickerPresets: string;
    savedProjectsTitle: string;
    saveNowBtn: string;
    projectNamePlaceholder: string;
    autoBackupBadge: string;
    openProjectBtn: string;
    deleteProjectBtn: string;
    exportJsonBtn: string;
    emptyProjects: string;
    localPrivacyNote: string;
  };
  monitor: {
    aspectRatio: string;
    safeGrid: string;
    rotateLandscape: string;
    play: string;
    pause: string;
    jumpStart: string;
    jumpEnd: string;
    prevFrame: string;
    nextFrame: string;
    emptyPreviewTitle: string;
    emptyPreviewDesc: string;
    pickVideoBtn: string;
    pickAudioBtn: string;
    dragHint: string;
    thermalBadgeEco: string;
    thermalBadgeBalanced: string;
    thermalBadgeMax: string;
    expandFullscreen: string;
    collapseFullscreen: string;
    masterVolume: string;
    muteMonitor: string;
  };
  timeline: {
    undo: string;
    redo: string;
    split: string;
    extractAudio: string;
    exportWav: string;
    reverseClip: string;
    duplicate: string;
    deleteClip: string;
    rippleDelete: string;
    snap: string;
    zoom: string;
    addText: string;
    fitAll: string;
    toggleLibrary: string;
    toggleInspector: string;
    noAudioStream: string;
    audioExtractedToast: string;
    autoAddedToast: string;
    storageRotatedToast: string;
    unsupportedFileToast: string;
    tracksLabel: string;
    addVideoTrack: string;
    addImageTrack: string;
    addTextTrack: string;
    addAudioTrack: string;
    removeTrack: string;
    moveTrackUp: string;
    moveTrackDown: string;
    trackNames: {
      V1: string;
      V2: string;
      I1: string;
      T1: string;
      A1: string;
      A2: string;
    };
    lockTrack: string;
    muteTrack: string;
    hideTrack: string;
    emptyTrackHint: string;
  };
  inspector: {
    noSelectionTitle: string;
    noSelectionDesc: string;
    tabs: {
      transform: string;
      color: string;
      chroma: string;
      transition: string;
      text: string;
      audio: string;
    };
    transform: {
      positionX: string;
      positionY: string;
      scale: string;
      rotation: string;
      opacity: string;
      blendMode: string;
      flipH: string;
      flipV: string;
      speed: string;
      reverse: string;
      kenBurns: string;
      keyframes: string;
      addKeyframe: string;
      clearKeyframes: string;
      resetTransform: string;
      kenBurnsModes: {
        none: string;
        zoomIn: string;
        zoomOut: string;
        panLeft: string;
        panRight: string;
      };
      blendModes: {
        'source-over': string;
        screen: string;
        multiply: string;
        overlay: string;
        lighten: string;
      };
    };
    color: {
      presets: string;
      brightness: string;
      contrast: string;
      saturation: string;
      temperature: string;
      vignette: string;
      blur: string;
      resetColor: string;
      presetNames: {
        original: string;
        tealOrange: string;
        vintage: string;
        noir: string;
        vivid: string;
        pastel: string;
        cyberCool: string;
      };
    };
    chroma: {
      enable: string;
      description: string;
      keyColor: string;
      presetGreen: string;
      presetBlue: string;
      tolerance: string;
      feather: string;
      spillReduction: string;
    };
    transition: {
      title: string;
      introTitle: string;
      outroTitle: string;
      duration: string;
      types: {
        none: string;
        crossfade: string;
        fadeBlack: string;
        slideLeft: string;
        slideRight: string;
        slideUp: string;
        slideDown: string;
        wipeLeft: string;
        wipeRight: string;
        wipeUp: string;
        wipeDown: string;
        splitHorizontal: string;
        splitVertical: string;
        curtainOpen: string;
        diamondWipe: string;
        iris: string;
        zoomIn: string;
        zoomOut: string;
        whipBlur: string;
        spinRotate: string;
        radialSpin: string;
        pixelate: string;
        flashWhite: string;
        glitch: string;
        rgbSplit: string;
        filmBurn: string;
      };
    };
    text: {
      content: string;
      subtitle: string;
      style: string;
      animation: string;
      font: string;
      fontSize: string;
      textColor: string;
      bgColor: string;
      strokeColor: string;
      styles: {
        clean: string;
        lowerThird: string;
        cinematic: string;
        neon: string;
        subtitleBox: string;
      };
      animations: {
        none: string;
        fade: string;
        pop: string;
        slideUp: string;
        typewriter: string;
      };
    };
    audio: {
      volume: string;
      gainDb: string;
      fxPreset: string;
      bassDb: string;
      trebleDb: string;
      pan: string;
      fadeIn: string;
      fadeOut: string;
      muteClip: string;
      reverseAudioNote: string;
      duckingNote: string;
      fxPresets: {
        none: string;
        classic: string;
        rap: string;
        sport: string;
        cinema: string;
        podcast: string;
        radio: string;
      };
    };
  };
  performance: {
    title: string;
    subtitle: string;
    presetTitle: string;
    presetEco: string;
    presetEcoDesc: string;
    presetBalanced: string;
    presetBalancedDesc: string;
    presetStudio: string;
    presetStudioDesc: string;
    previewResolution: string;
    resAuto: string;
    res480: string;
    res720: string;
    res1080: string;
    fpsCap: string;
    ecoThermalToggle: string;
    ecoThermalDesc: string;
    hardwareAccelToggle: string;
    hardwareAccelDesc: string;
    audioDuckingToggle: string;
    audioDuckingDesc: string;
    waveformsToggle: string;
    waveformsDesc: string;
    cpuEstimateLabel: string;
    cpuLoadLow: string;
    cpuLoadMedium: string;
    cpuLoadHigh: string;
    activeLayersCount: string;
    deviceClassLabel: string;
  };
  exportModal: {
    title: string;
    subtitle: string;
    resolution: string;
    fps: string;
    quality: string;
    qualityStandard: string;
    qualityHigh: string;
    qualityUltra: string;
    format: string;
    formatAuto: string;
    thermalPacing: string;
    thermalPacingDesc: string;
    estimatedSize: string;
    durationLabel: string;
    startExport: string;
    cancelExport: string;
    renderingTitle: string;
    renderingHint: string;
    completedTitle: string;
    downloadVideo: string;
    renderAnother: string;
    close: string;
    noClipsError: string;
  };
  guide: {
    title: string;
    subtitle: string;
    tabs: {
      workflow: string;
      mobileCpu: string;
      shortcuts: string;
    };
    steps: Array<{
      step: string;
      title: string;
      desc: string;
      tip: string;
    }>;
    cpuTips: Array<{
      title: string;
      desc: string;
    }>;
    shortcutsList: Array<{
      key: string;
      action: string;
    }>;
  };
}

export const translations: Record<Language, TranslationDictionary> = {
  vi: {
    brandName: 'CinePro Free',
    devBadge: 'Trần Cường DEV',
    localCpuBadge: 'Xử lý 100% trên CPU thiết bị · Tự lưu đè mỗi 5 phút',
    nav: {
      editor: 'Biên tập',
      library: 'Thêm & Dự án',
      projects: 'Dự án',
      performance: 'Tối ưu CPU',
      guide: 'Hướng dẫn',
      newProject: 'Dự án mới',
      exportVideo: 'Xuất Full HD / 2K / 4K',
      saveProject: 'Lưu dự án',
      savedToast: 'Đã lưu vào máy',
      autoBackupLabel: 'Tự backup 5p',
      landscapeBtn: 'Xoay ngang',
      languageLabel: 'VI',
    },
    newProjectModal: {
      title: 'Tạo Dự Án Mới?',
      desc: 'Bạn có muốn lưu dự án hiện tại vào bộ nhớ máy trước khi chuyển sang dự án mới không?',
      nameLabel: 'Tên dự án mới',
      defaultName: 'Dự án mới',
      saveAndNew: 'Có, lưu dự án cũ & Tạo mới',
      discardAndNew: 'Không lưu, Tạo mới ngay',
      cancel: 'Hủy',
    },
    mobileTabs: {
      media: 'Thêm / Dự án',
      timeline: 'Timeline',
      edit: 'Chỉnh sửa',
      cpu: 'Tối ưu CPU',
      guide: 'Hướng dẫn',
    },
    library: {
      title: 'Công cụ Thêm & Dự Án',
      importMedia: 'Chọn Video / Ảnh từ thiết bị',
      importAudio: 'Chọn Nhạc / Âm thanh từ thiết bị',
      directAddNote: 'Video, ảnh hoặc âm thanh bạn chọn chỉ liên kết trực tiếp từ máy để dựng trên Timeline (không sao chép nặng bộ nhớ ứng dụng).',
      importHint: 'Chạy hoàn toàn trong máy (PC, iOS, Android) · Không tải lên mạng',
      tabFootage: 'Video/Ảnh',
      tabMusic: 'Nhạc/SFX',
      tabText: 'Chữ',
      tabStickers: 'Nhãn',
      tabProjects: 'Dự án',
      recordVoice: 'Thu âm Giọng nói (Tự vào Timeline)',
      stopVoice: 'Dừng thu âm',
      recording: 'Đang thu âm...',
      micDenied: 'Không thể truy cập micro. Vui lòng cấp quyền trong trình duyệt.',
      addToTimeline: 'Thêm vào Timeline',
      addAsPip: 'Chèn lớp phủ (PIP)',
      bgmSection: 'Nhạc nền tạo sẵn (Thêm thẳng Timeline)',
      sfxSection: 'Hiệu ứng âm thanh SFX',
      textPresets: 'Mẫu chữ & Phụ đề động',
      stickerPresets: 'Nhãn dán Vector sắc nét',
      savedProjectsTitle: 'Dự án đã lưu & Auto-Backup (Chọn để mở lại)',
      saveNowBtn: 'Lưu dự án hiện tại',
      projectNamePlaceholder: 'Tên dự án của bạn...',
      autoBackupBadge: 'Tự backup 5 phút',
      openProjectBtn: 'Mở dự án này',
      deleteProjectBtn: 'Xóa',
      exportJsonBtn: 'Tải file dự án',
      emptyProjects: 'Chưa có dự án nào được lưu. Bấm Lưu dự án hoặc đợi sao lưu tự động mỗi 5 phút.',
      localPrivacyNote: 'Ứng dụng chỉ giữ liên kết tệp gốc trên thiết bị để tránh nặng máy và tự động dọn cache khi chuyển dự án mới.',
    },
    monitor: {
      aspectRatio: 'Khung hình',
      safeGrid: 'Lưới',
      rotateLandscape: 'Màn ngang',
      play: 'Phát',
      pause: 'Tạm dừng',
      jumpStart: 'Về đầu',
      jumpEnd: 'Đến cuối',
      prevFrame: 'Lùi 1 khung',
      nextFrame: 'Tiến 1 khung',
      emptyPreviewTitle: 'Dự án mới sẵn sàng',
      emptyPreviewDesc: 'Chọn video, hình ảnh hoặc âm thanh từ thiết bị để tự động đưa thẳng lên Timeline, hoặc mở lại dự án cũ trong tab Dự án.',
      pickVideoBtn: 'Chọn Video / Ảnh',
      pickAudioBtn: 'Chọn Âm thanh / Nhạc',
      dragHint: 'Kéo chữ để di chuyển · Chạm góc phải dưới ↘↖ để phóng to / thu nhỏ',
      thermalBadgeEco: 'Chế độ Mát máy · CPU nhẹ',
      thermalBadgeBalanced: 'Cân bằng CPU',
      thermalBadgeMax: 'Độ nét tối đa',
      expandFullscreen: 'Phóng to màn ngang',
      collapseFullscreen: 'Thu nhỏ màn hình',
      masterVolume: 'Âm lượng phát',
      muteMonitor: 'Tắt / Bật âm thanh',
    },
    timeline: {
      undo: 'Hoàn tác',
      redo: 'Làm lại',
      split: 'Cắt / Tách',
      extractAudio: 'Tách âm thanh',
      exportWav: 'Xuất file âm thanh (.WAV)',
      reverseClip: 'Đảo ngược',
      duplicate: 'Nhân đôi',
      deleteClip: 'Xóa',
      rippleDelete: 'Xóa dồn',
      snap: 'Hít mép',
      zoom: 'Thu phóng',
      addText: 'Thêm chữ',
      fitAll: 'Khớp toàn bộ',
      toggleLibrary: 'Bảng thêm',
      toggleInspector: 'Thuộc tính',
      noAudioStream: 'Clip video/ảnh này không có rãnh âm thanh gốc để tách.',
      audioExtractedToast: 'Đã tách âm thanh xuống track âm thanh để tùy chỉnh!',
      autoAddedToast: 'Đã tự động đưa tệp từ thiết bị thẳng vào Timeline!',
      storageRotatedToast: 'Bộ nhớ nội bộ vượt 3GB: Đã tự xóa cuốn chiếu 1GB dữ liệu cũ nhất.',
      unsupportedFileToast: 'Không tìm thấy tệp Video, Ảnh hoặc Âm thanh hợp lệ.',
      tracksLabel: 'Tracks',
      addVideoTrack: '+ Track Video',
      addImageTrack: '+ Track Hình',
      addTextTrack: '+ Track Chữ',
      addAudioTrack: '+ Track Nhạc',
      removeTrack: 'Xóa track trống',
      moveTrackUp: 'Đưa lớp track lên trên',
      moveTrackDown: 'Đưa lớp track xuống dưới',
      trackNames: {
        V1: 'Video 1',
        V2: 'Video 2',
        I1: 'Hình ảnh',
        T1: 'Chữ & Phụ đề',
        A1: 'Âm thanh',
        A2: 'Âm thanh 2',
      },
      lockTrack: 'Khóa track',
      muteTrack: 'Tắt tiếng track',
      hideTrack: 'Ẩn track',
      emptyTrackHint: 'Chọn video, ảnh hoặc âm thanh từ thiết bị để đưa thẳng vào Timeline',
    },
    inspector: {
      noSelectionTitle: 'Chưa chọn đối tượng nào',
      noSelectionDesc: 'Chạm vào một clip Video, Ảnh, Chữ hoặc Nhạc trên Timeline để mở công cụ chỉnh sửa chuyên sâu.',
      tabs: {
        transform: 'Khung & Tua ngược',
        color: 'Màu & LUT',
        chroma: 'Phông xanh',
        transition: 'Chuyển cảnh',
        text: 'Chữ & Font',
        audio: 'Âm thanh & FX',
      },
      transform: {
        positionX: 'Vị trí ngang (X)',
        positionY: 'Vị trí dọc (Y)',
        scale: 'Phóng to / Thu nhỏ',
        rotation: 'Xoay góc',
        opacity: 'Độ mờ đục',
        blendMode: 'Chế độ hòa trộn',
        flipH: 'Lật ngang',
        flipV: 'Lật dọc',
        speed: 'Tốc độ phát',
        reverse: 'Tua ngược / Đảo ngược clip',
        kenBurns: 'Chuyển động ảnh (Pan & Zoom)',
        keyframes: 'Khung hình chính (Keyframe)',
        addKeyframe: 'Gắn Keyframe tại đây',
        clearKeyframes: 'Xóa Keyframes',
        resetTransform: 'Đặt lại vị trí',
        kenBurnsModes: {
          none: 'Tĩnh',
          zoomIn: 'Zoom vào mượt',
          zoomOut: 'Zoom ra mượt',
          panLeft: 'Lia sang trái',
          panRight: 'Lia sang phải',
        },
        blendModes: {
          'source-over': 'Bình thường (Normal)',
          screen: 'Lọc sáng (Screen)',
          multiply: 'Làm tối (Multiply)',
          overlay: 'Phủ tương phản (Overlay)',
          lighten: 'Sáng hơn (Lighten)',
        },
      },
      color: {
        presets: 'Bộ lọc màu điện ảnh (LUT)',
        brightness: 'Độ sáng',
        contrast: 'Tương phản',
        saturation: 'Độ bão hòa màu',
        temperature: 'Nhiệt độ màu (Ấm/Lạnh)',
        vignette: 'Tối góc điện ảnh',
        blur: 'Làm mờ nền',
        resetColor: 'Khôi phục màu gốc',
        presetNames: {
          original: 'Màu gốc',
          tealOrange: 'Điện ảnh Teal & Cam',
          vintage: 'Phim cổ điển',
          noir: 'Đen trắng Noir',
          vivid: 'Rực rỡ Vlog',
          pastel: 'Nhẹ nhàng Pastel',
          cyberCool: 'Ánh xanh hiện đại',
        },
      },
      chroma: {
        enable: 'Bật tách phông xanh (Chroma Key)',
        description: 'Tự động xóa nền xanh lá hoặc xanh dương theo thời gian thực ngay trên CPU thiết bị.',
        keyColor: 'Màu nền cần xóa',
        presetGreen: 'Xanh lá chuẩn',
        presetBlue: 'Xanh dương chuẩn',
        tolerance: 'Độ nhạy vùng màu',
        feather: 'Làm mượt viền',
        spillReduction: 'Khử ám xanh viền',
      },
      transition: {
        title: 'Hiệu ứng chuyển cảnh Đầu vào & Đầu ra (26 kiểu)',
        introTitle: 'Đầu vào clip (Intro)',
        outroTitle: 'Đầu ra clip (Outro)',
        duration: 'Thời lượng chuyển cảnh',
        types: {
          none: 'Không chuyển cảnh',
          crossfade: 'Mờ dần (Crossfade)',
          fadeBlack: 'Mờ qua đen điện ảnh',
          slideLeft: 'Trượt sang trái',
          slideRight: 'Trượt sang phải',
          slideUp: 'Trượt lên trên',
          slideDown: 'Trượt xuống dưới',
          wipeLeft: 'Quét sang trái',
          wipeRight: 'Quét sang phải',
          wipeUp: 'Gạt từ dưới lên',
          wipeDown: 'Gạt từ trên xuống',
          splitHorizontal: 'Mở rèm hai bên',
          splitVertical: 'Mở rèm trên dưới',
          curtainOpen: 'Mở màn sân khấu',
          diamondWipe: 'Mở hình thoi',
          iris: 'Mở vòng tròn (Iris)',
          zoomIn: 'Phóng đại vào',
          zoomOut: 'Thu nhỏ ra',
          whipBlur: 'Lia nhanh mờ',
          spinRotate: 'Xoay chuyển cảnh',
          radialSpin: 'Xoáy tốc độ cao',
          pixelate: 'Vỡ điểm ảnh (Pixel)',
          flashWhite: 'Chớp sáng trắng',
          glitch: 'Nhiễu kỹ thuật số',
          rgbSplit: 'Tách kênh màu RGB',
          filmBurn: 'Cháy sáng phim',
        },
      },
      text: {
        content: 'Nội dung chữ chính',
        subtitle: 'Dòng phụ đề nhỏ (tùy chọn)',
        style: 'Mẫu khung chữ',
        animation: 'Hiệu ứng xuất hiện',
        font: 'Phông chữ (Font)',
        fontSize: 'Cỡ chữ',
        textColor: 'Màu chữ',
        bgColor: 'Màu nền hộp',
        strokeColor: 'Màu viền chữ',
        styles: {
          clean: 'Chữ sạch tối giản',
          lowerThird: 'Bảng tên góc dưới',
          cinematic: 'Tiêu đề điện ảnh',
          neon: 'Phát sáng nổi bật',
          subtitleBox: 'Hộp phụ đề nền tối',
        },
        animations: {
          none: 'Hiện ngay',
          fade: 'Mờ dần vào',
          pop: 'Nảy đàn hồi (Pop)',
          slideUp: 'Trượt lên mượt',
          typewriter: 'Đánh máy từng chữ',
        },
      },
      audio: {
        volume: 'Âm lượng chính',
        gainDb: 'Khuếch đại Gain (dB)',
        fxPreset: 'Hiệu ứng âm thanh FX / EQ',
        bassDb: 'Âm trầm (Bass)',
        trebleDb: 'Âm cao (Treble)',
        pan: 'Cân bằng Trái / Phải (Pan)',
        fadeIn: 'Tăng âm dần (Fade In)',
        fadeOut: 'Giảm âm dần (Fade Out)',
        muteClip: 'Tắt tiếng clip này',
        reverseAudioNote: 'Tua ngược đang bật: âm thanh của clip này cũng phát ngược theo hình.',
        duckingNote: 'Tự động giảm nhạc nền khi có giọng nói đang bật trong mục Tối ưu CPU.',
        fxPresets: {
          none: 'Mặc định (Flat)',
          classic: 'Classic (Cổ điển êm dịu)',
          rap: 'Rap / Hip-Hop (Bass mạnh)',
          sport: 'Sport (Thể thao sôi động)',
          cinema: 'Cinema (Rạp chiếu phim)',
          podcast: 'Giọng nói (Podcast rõ nét)',
          radio: 'Radio / Bộ đàm cổ điển',
        },
      },
    },
    performance: {
      title: 'Tối ưu CPU & Chống nóng máy',
      subtitle: 'Vận hành 100% trên CPU thiết bị. Điều chỉnh Proxy xem trước và FPS để máy Android, iOS hoặc PC chạy mượt và mát ngay cả khi dựng video nhiều lớp.',
      presetTitle: 'Chế độ thiết bị nhanh',
      presetEco: 'Siêu mát (Android / iPhone tầm trung)',
      presetEcoDesc: 'Preview 480p · 24fps · Tắt vẽ sóng âm động · Giảm tải CPU tối đa.',
      presetBalanced: 'Cân bằng (Khuyên dùng)',
      presetBalancedDesc: 'Preview 720p · 30fps · Mượt mà cho hầu hết điện thoại và laptop.',
      presetStudio: 'Siêu nét (PC / Flagship)',
      presetStudioDesc: 'Preview 1080p · 60fps · Hiển thị đầy đủ sóng âm và hiệu ứng thời gian thực.',
      previewResolution: 'Độ phân giải khung xem trước (Proxy)',
      resAuto: 'Tự động theo thiết bị',
      res480: '480p (Nhẹ nhất / Mát máy)',
      res720: '720p (Cân bằng)',
      res1080: '1080p (Nét cao)',
      fpsCap: 'Giới hạn FPS xem trước',
      ecoThermalToggle: 'Chế độ chống nóng máy (Eco Thermal)',
      ecoThermalDesc: 'Tái sử dụng bộ nhớ đệm Canvas và giãn nhịp xử lý khung hình để hạn chế quá nhiệt SoC.',
      hardwareAccelToggle: 'Ưu tiên giải mã phần cứng thiết bị',
      hardwareAccelDesc: 'Kết hợp bộ tăng tốc đồ họa nội bộ trình duyệt khi ghép lớp phủ và xuất video.',
      audioDuckingToggle: 'Tự động giảm nhạc nền (Audio Ducking)',
      audioDuckingDesc: 'Tự động hạ âm lượng track Nhạc nền (A1) khi có giọng nói/SFX trên track A2.',
      waveformsToggle: 'Vẽ sóng âm thanh trên Timeline',
      waveformsDesc: 'Tắt mục này trên điện thoại yếu để cuộn Timeline nhanh hơn.',
      cpuEstimateLabel: 'Mức tải CPU thiết bị dự kiến',
      cpuLoadLow: 'Nhẹ · Rất mát máy',
      cpuLoadMedium: 'Trung bình · Ổn định',
      cpuLoadHigh: 'Cao · Nên chọn Proxy 480p/720p',
      activeLayersCount: 'Số lớp xử lý đồng thời',
      deviceClassLabel: 'Phần cứng phát hiện',
    },
    exportModal: {
      title: 'Xuất Video (MP4 · WebM)',
      subtitle: 'Tự động chuẩn hóa hình ảnh sắc nét và âm thanh sạch chuẩn studio 48.000 Hz, sẵn sàng tải về máy.',
      resolution: 'Độ phân giải đầu ra',
      fps: 'Tốc độ khung hình (FPS)',
      quality: 'Chất lượng Bitrate',
      qualityStandard: 'Tiêu chuẩn (Nhẹ file)',
      qualityHigh: 'Cao (Sắc nét)',
      qualityUltra: 'Master Siêu nét',
      format: 'Định dạng xuất',
      formatAuto: 'Tự động tối ưu cho thiết bị (MP4 / WebM)',
      thermalPacing: 'Điều tiết nhịp CPU khi xuất (Chống nóng máy)',
      thermalPacingDesc: 'Giữ nhiệt độ điện thoại ổn định khi render video 2K/4K bằng cách chia nhịp xử lý hợp lý.',
      estimatedSize: 'Dung lượng ước tính',
      durationLabel: 'Tổng thời lượng',
      startExport: 'Bắt đầu xuất Video',
      cancelExport: 'Hủy quá trình',
      renderingTitle: 'Đang kết xuất hình ảnh & âm thanh chuẩn cao...',
      renderingHint: 'Quá trình xuất chạy im lặng để tập trung chất lượng. Vui lòng giữ màn hình sáng cho đến khi xong.',
      completedTitle: 'Xuất video thành công!',
      downloadVideo: 'Tải Video về máy',
      renderAnother: 'Xuất lại cấu hình khác',
      close: 'Đóng',
      noClipsError: 'Timeline đang trống. Hãy thêm ít nhất 1 video, ảnh hoặc chữ trước khi xuất.',
    },
    guide: {
      title: 'Hướng dẫn dựng video từ A đến Z',
      subtitle: 'Hiểu nhanh toàn bộ công cụ mới nhất: chọn tệp bộ nhớ trong, sắp xếp lớp track, kéo giãn ảnh, zoom chữ trực tiếp và xuất video chuẩn studio.',
      tabs: {
        workflow: 'Quy trình 6 bước A–Z',
        mobileCpu: 'Mẹo mượt & mát máy',
        shortcuts: 'Phím tắt PC',
      },
      steps: [
        {
          step: 'Bước 01',
          title: 'Chọn Tệp Từ Bộ Nhớ Trong & Tự Lưu Đè Mỗi 5 Phút',
          desc: 'Bấm chọn Video, Ảnh hoặc Nhạc để mở thẳng thư mục Tập tin / Bộ nhớ trong trên PC, Android và iOS. Clip tự động vào Timeline ở trạng thái mặc định sạch (không tự hiệu ứng hay mờ dần). Mỗi 5 phút hệ thống tự lưu đè lên dự án đang làm để không sinh thêm bản trùng.',
          tip: 'Mẹo: Ứng dụng chỉ giữ liên kết tệp gốc để không làm nặng máy và tự dọn bộ nhớ đệm khi bạn bấm Dự án mới.',
        },
        {
          step: 'Bước 02',
          title: 'Tự Do Đổi Lớp Track & Kéo Giãn Ảnh / Chữ Theo Nhạc',
          desc: 'Dự án mới luôn có sẵn 5 track trống (1 Chữ, 1 Hình, 2 Video, 1 Nhạc). Bạn có thể kéo thả hoặc bấm mũi tên Lên/Xuống để đổi thứ tự lớp hiển thị trên/dưới giữa Video, Hình và Chữ; các track Âm thanh nằm dưới cùng và cũng đổi thứ tự được. Kéo mép phải ảnh hoặc chữ để kéo dài tùy ý, Timeline tự cuộn theo khi kéo ra sát mép.',
          tip: 'Mẹo: Bấm "Cắt / Tách" tại vạch đỏ để cắt clip, bấm "Đảo ngược" để tua ngược cả hình và âm thanh.',
        },
        {
          step: 'Bước 03',
          title: 'Kéo Vị Trí Chữ Tự Do & Zoom Nhanh Góc Phải Dưới (↘↖)',
          desc: 'Chạm và kéo trực tiếp dòng chữ hoặc nhãn dán trên màn hình xem trước để đặt ở bất kỳ đâu. Khi chạm chọn chữ, góc dưới bên phải khung chữ hiện nút 2 mũi tên chéo (↘↖) giúp kéo phóng to/thu nhỏ cỡ chữ ngay trên màn hình.',
          tip: 'Mẹo: Bạn vẫn có thể tinh chỉnh chi tiết Font chữ (18 font đa nền tảng), màu viền, hiệu ứng xuất hiện trong tab Chữ & Font.',
        },
        {
          step: 'Bước 04',
          title: '26 Chuyển Cảnh Đầu Vào & Đầu Ra · Phông Xanh & Màu LUT',
          desc: 'Khi mới thêm vào, video và ảnh không gắn sẵn chuyển cảnh. Mở tab "Chuyển cảnh" để tự chọn trong 26 hiệu ứng cho cả Đầu vào (Intro) và Đầu ra (Outro). Mở tab Phông xanh để xóa nền xanh và Màu & LUT để chỉnh màu điện ảnh.',
          tip: 'Đặt thời lượng chuyển cảnh từ 0.5s đến 1.0s để nối cảnh mượt tự nhiên.',
        },
        {
          step: 'Bước 05',
          title: 'Phóng Toàn Màn Hình Ngang & Thanh Âm Lượng Trực Tiếp',
          desc: 'Ở thanh điều khiển dưới màn hình xem trước, kéo thanh Âm lượng (cạnh biểu tượng loa) để tăng/giảm tiếng kiểm tra trực tiếp, hoặc bấm nút Phóng to ngay bên cạnh để mở toàn màn hình theo hướng ngang trên cả Android, iOS và PC với đầy đủ nút Phát/Tạm dừng.',
          tip: 'Bấm nút "Tách âm thanh" để đưa tiếng video xuống track âm thanh chỉnh Gain (dB), Classic, Rap, Sport hoặc xuất file .WAV.',
        },
        {
          step: 'Bước 06',
          title: 'Xuất Video MP4 / WebM Chuẩn Cao & Chuông Báo Hoàn Thành',
          desc: 'Bấm nút Xuất ở góc trên bên phải, chọn MP4 (mặc định) hoặc WebM cùng độ phân giải HD, Full HD, 2K hoặc 4K (24/30/60 FPS). Quá trình xuất chạy im lặng với âm thanh 48.000 Hz / 320 kbps sạch tiếng và tự phát tiếng chuông báo ngay khi hoàn tất.',
          tip: 'Sau khi nghe tiếng chuông báo xong, bạn có thể xem thử ngay và bấm "Tải Video về máy".',
        },
      ],
      cpuTips: [
        {
          title: '100% Xử lý tại máy – Không làm nặng bộ nhớ thiết bị',
          desc: 'Tất cả video, ảnh, nhạc chỉ đọc trực tiếp theo đường dẫn tệp gốc từ máy bạn, không tải lên mạng và tự động dọn cache khi chuyển dự án mới.',
        },
        {
          title: 'Tách biệt độ phân giải Dựng (Proxy) và Xuất (Full HD / 2K / 4K)',
          desc: 'Chọn xem trước 480p hoặc 720p ở mục Tối ưu CPU để máy mát và mượt, trong khi lúc xuất vẫn chọn Full HD, 2K hoặc 4K sắc nét.',
        },
        {
          title: 'Chế độ Chống nóng máy (Eco Thermal) trên Android & iOS',
          desc: 'Tái sử dụng vùng đệm Canvas, giới hạn FPS xem trước và giảm vẽ lại sóng âm liên tục để tránh nóng máy khi dựng nhiều lớp.',
        },
        {
          title: 'Lưu đè tự động mỗi 5 phút & Lưu thủ công an toàn',
          desc: 'Dự án tự động cập nhật chồng lên bản lưu trước mỗi 5 phút để không tốn dung lượng và giữ nguyên bản mới nhất nếu mất điện.',
        },
      ],
      shortcutsList: [
        { key: 'Space', action: 'Phát / Tạm dừng video' },
        { key: 'S', action: 'Cắt / Tách clip tại vị trí thanh thời gian' },
        { key: 'R', action: 'Đảo ngược / Tua ngược clip đang chọn' },
        { key: 'Delete / Backspace', action: 'Xóa clip đang chọn' },
        { key: 'Ctrl + Z / Ctrl + Y', action: 'Hoàn tác / Làm lại' },
        { key: 'Mũi tên Trái / Phải', action: 'Tua lùi / tiến 1 khung hình' },
      ],
    },
  },
  en: {
    brandName: 'CinePro Free',
    devBadge: 'Trần Cường DEV',
    localCpuBadge: '100% On-Device CPU Processing · Overwrite Auto-Backup every 5 min',
    nav: {
      editor: 'Editor',
      library: 'Add & Projects',
      projects: 'Projects',
      performance: 'CPU Optimize',
      guide: 'Guide',
      newProject: 'New Project',
      exportVideo: 'Export HD / 2K / 4K',
      saveProject: 'Save Project',
      savedToast: 'Saved locally',
      autoBackupLabel: 'Auto-backup 5m',
      landscapeBtn: 'Landscape',
      languageLabel: 'EN',
    },
    newProjectModal: {
      title: 'Create New Project?',
      desc: 'Do you want to save your current project locally before switching to a fresh project?',
      nameLabel: 'New Project Name',
      defaultName: 'Untitled Project',
      saveAndNew: 'Save Current & Create New',
      discardAndNew: 'Don’t Save, Create New',
      cancel: 'Cancel',
    },
    mobileTabs: {
      media: 'Add / Proj',
      timeline: 'Timeline',
      edit: 'Inspect',
      cpu: 'CPU Cool',
      guide: 'Guide',
    },
    library: {
      title: 'Add Media & Projects',
      importMedia: 'Pick Video / Photo from Device',
      importAudio: 'Pick Audio / Music from Device',
      directAddNote: 'Files you pick link directly from your device onto the Timeline without copying heavy media blobs into app storage.',
      importHint: 'Runs 100% locally on PC, iOS & Android · Never uploaded',
      tabFootage: 'Video/Photo',
      tabMusic: 'Music/FX',
      tabText: 'Titles',
      tabStickers: 'Stickers',
      tabProjects: 'Projects',
      recordVoice: 'Record Voiceover (Auto Timeline)',
      stopVoice: 'Stop Recording',
      recording: 'Recording...',
      micDenied: 'Microphone permission denied. Please allow access in your browser.',
      addToTimeline: 'Add to Timeline',
      addAsPip: 'Add as Overlay (PIP)',
      bgmSection: 'Synth Background Music (Direct Timeline)',
      sfxSection: 'Sound Effects (SFX)',
      textPresets: 'Animated Title Presets',
      stickerPresets: 'Crisp Vector Stickers',
      savedProjectsTitle: 'Saved Projects & 5-Min Auto-Backups',
      saveNowBtn: 'Save Current Project',
      projectNamePlaceholder: 'Project title...',
      autoBackupBadge: '5-Min Auto-Backup',
      openProjectBtn: 'Open Project',
      deleteProjectBtn: 'Delete',
      exportJsonBtn: 'Export File',
      emptyProjects: 'No saved projects yet. Save manually or wait for 5-minute local auto-backup.',
      localPrivacyNote: 'Files stay referenced directly from your device without heavy app copies, and caches clean automatically on New Project.',
    },
    monitor: {
      aspectRatio: 'Ratio',
      safeGrid: 'Grid',
      rotateLandscape: 'Landscape',
      play: 'Play',
      pause: 'Pause',
      jumpStart: 'Jump to Start',
      jumpEnd: 'Jump to End',
      prevFrame: 'Previous Frame',
      nextFrame: 'Next Frame',
      emptyPreviewTitle: 'New Project Ready',
      emptyPreviewDesc: 'Pick a video, photo, or audio file from your device to place it directly on the Timeline, or open a saved project in the Projects tab.',
      pickVideoBtn: 'Pick Video / Photo',
      pickAudioBtn: 'Pick Audio / Music',
      dragHint: 'Drag text to move · Drag bottom-right corner ↘↖ to zoom size',
      thermalBadgeEco: 'Eco Thermal · Cool CPU',
      thermalBadgeBalanced: 'Balanced CPU',
      thermalBadgeMax: 'Full Detail Preview',
      expandFullscreen: 'Fullscreen Landscape',
      collapseFullscreen: 'Exit Fullscreen',
      masterVolume: 'Playback Volume',
      muteMonitor: 'Mute / Unmute Preview',
    },
    timeline: {
      undo: 'Undo',
      redo: 'Redo',
      split: 'Split',
      extractAudio: 'Detach Audio',
      exportWav: 'Export Audio (.WAV)',
      reverseClip: 'Reverse',
      duplicate: 'Duplicate',
      deleteClip: 'Delete',
      rippleDelete: 'Ripple Delete',
      snap: 'Snap',
      zoom: 'Zoom',
      addText: 'Add Title',
      fitAll: 'Fit View',
      toggleLibrary: 'Add Panel',
      toggleInspector: 'Inspector',
      noAudioStream: 'This clip has no embedded audio track to detach.',
      audioExtractedToast: 'Audio detached onto audio track for independent editing!',
      autoAddedToast: 'Added directly onto Timeline!',
      storageRotatedToast: 'Local storage exceeded 3GB: automatically cleared 1GB of oldest items.',
      unsupportedFileToast: 'No supported Video, Image, or Audio files selected.',
      tracksLabel: 'Tracks',
      addVideoTrack: '+ Video Track',
      addImageTrack: '+ Image Track',
      addTextTrack: '+ Text Track',
      addAudioTrack: '+ Audio Track',
      removeTrack: 'Remove empty track',
      moveTrackUp: 'Move track layer up',
      moveTrackDown: 'Move track layer down',
      trackNames: {
        V1: 'Video 1',
        V2: 'Video 2',
        I1: 'Image / Photo',
        T1: 'Titles & Text',
        A1: 'Audio Track',
        A2: 'Audio Track 2',
      },
      lockTrack: 'Lock track',
      muteTrack: 'Mute track',
      hideTrack: 'Hide track',
      emptyTrackHint: 'Pick video, photo, or audio from your device to add straight onto the Timeline',
    },
    inspector: {
      noSelectionTitle: 'No Clip Selected',
      noSelectionDesc: 'Select any video, photo, overlay, title, or audio clip on the timeline to edit its properties.',
      tabs: {
        transform: 'Transform & Reverse',
        color: 'Color & LUT',
        chroma: 'Chroma Key',
        transition: 'Transition',
        text: 'Font & Text',
        audio: 'Audio & FX',
      },
      transform: {
        positionX: 'Position X',
        positionY: 'Position Y',
        scale: 'Scale',
        rotation: 'Rotation',
        opacity: 'Opacity',
        blendMode: 'Blend Mode',
        flipH: 'Flip Horizontal',
        flipV: 'Flip Vertical',
        speed: 'Playback Speed',
        reverse: 'Reverse Video / Clip',
        kenBurns: 'Photo Motion (Pan & Zoom)',
        keyframes: 'Keyframes',
        addKeyframe: 'Add Keyframe Here',
        clearKeyframes: 'Clear Keyframes',
        resetTransform: 'Reset Transform',
        kenBurnsModes: {
          none: 'Static',
          zoomIn: 'Smooth Zoom In',
          zoomOut: 'Smooth Zoom Out',
          panLeft: 'Pan Left',
          panRight: 'Pan Right',
        },
        blendModes: {
          'source-over': 'Normal',
          screen: 'Screen',
          multiply: 'Multiply',
          overlay: 'Overlay',
          lighten: 'Lighten',
        },
      },
      color: {
        presets: 'Cinematic LUT Presets',
        brightness: 'Brightness',
        contrast: 'Contrast',
        saturation: 'Saturation',
        temperature: 'Color Temperature',
        vignette: 'Vignette',
        blur: 'Blur',
        resetColor: 'Reset Color',
        presetNames: {
          original: 'Original',
          tealOrange: 'Cinema Teal & Orange',
          vintage: 'Vintage Film',
          noir: 'Noir B&W',
          vivid: 'Vivid Vlog',
          pastel: 'Soft Pastel',
          cyberCool: 'Cool Crisp',
        },
      },
      chroma: {
        enable: 'Enable Chroma Key (Green Screen)',
        description: 'Remove green or blue backgrounds in real time directly on your device CPU.',
        keyColor: 'Key Color',
        presetGreen: 'Chroma Green',
        presetBlue: 'Chroma Blue',
        tolerance: 'Color Tolerance',
        feather: 'Edge Feather',
        spillReduction: 'Spill Suppression',
      },
      transition: {
        title: 'Clip Intro & Outro Transitions (26 Styles)',
        introTitle: 'Intro (Entry Transition)',
        outroTitle: 'Outro (Exit Transition)',
        duration: 'Transition Duration',
        types: {
          none: 'None',
          crossfade: 'Crossfade',
          fadeBlack: 'Dip to Black',
          slideLeft: 'Slide Left',
          slideRight: 'Slide Right',
          slideUp: 'Slide Up',
          slideDown: 'Slide Down',
          wipeLeft: 'Wipe Left',
          wipeRight: 'Wipe Right',
          wipeUp: 'Wipe Up',
          wipeDown: 'Wipe Down',
          splitHorizontal: 'Split Curtain H',
          splitVertical: 'Split Curtain V',
          curtainOpen: 'Theater Curtain',
          diamondWipe: 'Diamond Wipe',
          iris: 'Circle Iris',
          zoomIn: 'Zoom In',
          zoomOut: 'Zoom Out',
          whipBlur: 'Whip Blur',
          spinRotate: 'Spin Rotate',
          radialSpin: 'Radial Warp Spin',
          pixelate: 'Pixel Dissolve',
          flashWhite: 'Flash White',
          glitch: 'Digital Glitch',
          rgbSplit: 'RGB Chromatic Split',
          filmBurn: 'Film Burn',
        },
      },
      text: {
        content: 'Primary Text',
        subtitle: 'Secondary Subtitle (Optional)',
        style: 'Title Template',
        animation: 'Entrance Animation',
        font: 'Font Family',
        fontSize: 'Font Size',
        textColor: 'Text Color',
        bgColor: 'Box Color',
        strokeColor: 'Outline Color',
        styles: {
          clean: 'Clean Minimal',
          lowerThird: 'Lower Third Bar',
          cinematic: 'Cinematic Title',
          neon: 'High-Contrast Glow',
          subtitleBox: 'Caption Box',
        },
        animations: {
          none: 'Instant',
          fade: 'Fade In',
          pop: 'Elastic Pop',
          slideUp: 'Slide Up',
          typewriter: 'Typewriter',
        },
      },
      audio: {
        volume: 'Master Volume',
        gainDb: 'Gain Boost / Cut (dB)',
        fxPreset: 'Audio FX / EQ Preset',
        bassDb: 'Bass',
        trebleDb: 'Treble',
        pan: 'Stereo Pan (L / R)',
        fadeIn: 'Fade In',
        fadeOut: 'Fade Out',
        muteClip: 'Mute Clip',
        reverseAudioNote: 'Reverse enabled: audio plays backwards in sync with video.',
        duckingNote: 'Auto-ducking for background music can be toggled in CPU Optimize.',
        fxPresets: {
          none: 'Flat (Default)',
          classic: 'Classic (Warm & Smooth)',
          rap: 'Rap / Hip-Hop (Deep Punch)',
          sport: 'Sport (Energetic Clarity)',
          cinema: 'Cinema (Wide Surround Feel)',
          podcast: 'Voice / Podcast',
          radio: 'Vintage Radio',
        },
      },
    },
    performance: {
      title: 'CPU & Thermal Optimization',
      subtitle: '100% local CPU processing. Tune preview proxy resolution and frame rate so mid-range Android, iOS, and PC hardware stays cool while exporting Full HD, 2K, or 4K.',
      presetTitle: 'Device Performance Profiles',
      presetEco: 'Eco Cool (Mid-range Android / iOS)',
      presetEcoDesc: '480p Proxy · 24fps cap · Minimal waveform redraw · Lowest heat.',
      presetBalanced: 'Balanced (Recommended)',
      presetBalancedDesc: '720p Proxy · 30fps cap · Smooth scrubbing on phones and laptops.',
      presetStudio: 'Full Studio (PC / Flagship)',
      presetStudioDesc: '1080p Proxy · 60fps · Full live waveforms and max preview sharpness.',
      previewResolution: 'Preview Proxy Resolution',
      resAuto: 'Auto Adaptive',
      res480: '480p (Coolest CPU)',
      res720: '720p (Balanced)',
      res1080: '1080p (Sharp)',
      fpsCap: 'Preview FPS Cap',
      ecoThermalToggle: 'Eco Thermal Mode',
      ecoThermalDesc: 'Reuses offscreen canvas buffers and paces frame composites to prevent mobile SoC overheating.',
      hardwareAccelToggle: 'Prefer Device Acceleration',
      hardwareAccelDesc: 'Uses local browser hardware decode/encode pipelines when available.',
      audioDuckingToggle: 'Auto Audio Ducking',
      audioDuckingDesc: 'Automatically lowers music (A1) volume whenever voiceover or SFX (A2) plays.',
      waveformsToggle: 'Timeline Audio Waveforms',
      waveformsDesc: 'Disable on older mobile devices for faster timeline scrolling.',
      cpuEstimateLabel: 'Estimated Device CPU Load',
      cpuLoadLow: 'Light · Cool Operation',
      cpuLoadMedium: 'Moderate · Stable',
      cpuLoadHigh: 'Heavy · Consider 480p/720p Proxy',
      activeLayersCount: 'Concurrent Active Layers',
      deviceClassLabel: 'Detected Hardware',
    },
    exportModal: {
      title: 'Export Video (MP4 · WebM)',
      subtitle: 'Renders crisp video frames and clean 48,000 Hz studio audio ready to save directly to your device.',
      resolution: 'Output Resolution',
      fps: 'Frame Rate (FPS)',
      quality: 'Bitrate Quality',
      qualityStandard: 'Standard (Compact)',
      qualityHigh: 'High (Crisp)',
      qualityUltra: 'Master Ultra Sharp',
      format: 'Format (MP4 / WebM)',
      formatAuto: 'Auto Device-Optimal (MP4 / WebM)',
      thermalPacing: 'Thermal Pacing during Export',
      thermalPacingDesc: 'Cooperative frame pacing keeps mobile processors cool during 2K/4K renders.',
      estimatedSize: 'Estimated File Size',
      durationLabel: 'Total Duration',
      startExport: 'Start Video Export',
      cancelExport: 'Cancel Export',
      renderingTitle: 'Rendering high-clarity video & clean audio...',
      renderingHint: 'Export runs silently for maximum accuracy. Keep this screen active until finished.',
      completedTitle: 'Video Export Complete!',
      downloadVideo: 'Download Video',
      renderAnother: 'Export Another Format',
      close: 'Close',
      noClipsError: 'Timeline is empty. Add at least one clip, photo, or title before exporting.',
    },
    guide: {
      title: 'Complete Beginner Video Editing Guide',
      subtitle: 'Master every tool: device Files picker, flexible track layering, infinite elastic photo/title stretch, canvas text zoom, and crisp studio export.',
      tabs: {
        workflow: '6-Step Workflow',
        mobileCpu: 'Cool CPU Tips',
        shortcuts: 'PC Shortcuts',
      },
      steps: [
        {
          step: 'Step 01',
          title: 'Device Files Picker & 5-Min Overwrite Auto-Save',
          desc: 'Pick Video, Photo, or Audio directly from your device internal storage/Files app on PC, Android, and iOS. Clips land on the Timeline completely clean (no forced effects or fades). Every 5 minutes, CinePro Free overwrites your latest backup slot in place without creating duplicates.',
          tip: 'Tip: Media files are linked directly from your device without heavy app copies, and caches clean automatically on New Project.',
        },
        {
          step: 'Step 02',
          title: 'Free Track Reordering & Elastic Photo/Text Stretch',
          desc: 'Every new project starts with 5 empty tracks (1 Text, 1 Image, 2 Video, 1 Audio). Drag tracks or tap the large Up/Down arrows to reorder visual layers freely, while Audio tracks stay below and reorder among themselves. Drag the right edge of any photo or title to stretch indefinitely—the timeline auto-scrolls at edges.',
          tip: 'Tip: Use Split at the playhead to cut clips, and Reverse to play video and audio backwards.',
        },
        {
          step: 'Step 03',
          title: 'Drag Text Anywhere & Corner Diagonal Zoom (↘↖)',
          desc: 'Touch and drag titles or stickers directly on the preview screen to position them anywhere. When selected, use the bottom-right ↘↖ diagonal handle to resize font size effortlessly right on screen.',
          tip: 'Tip: Customize 18 cross-platform fonts, outlines, and animations in the Font & Text inspector tab.',
        },
        {
          step: 'Step 04',
          title: 'Intro & Outro 26 Transitions · Chroma Key & LUTs',
          desc: 'Newly imported media starts clean with zero transitions. Open the Transition tab to apply any of 26 styles for both Intro and Outro. Use Chroma Key to remove green screens and Color & LUT for instant cinematic grading.',
          tip: '0.5s to 1.0s transition duration usually feels natural.',
        },
        {
          step: 'Step 05',
          title: 'Fullscreen Landscape Monitor & Live Volume Control',
          desc: 'Slide the Volume bar beside the speaker icon to adjust live playback level anytime, and tap the Fullscreen Landscape button next to it to expand the preview monitor with Play/Pause controls horizontally on Android, iOS, and PC.',
          tip: 'Use Detach Audio to move video audio onto its own track for Gain (dB), Classic/Rap/Sport EQ, or .WAV export.',
        },
        {
          step: 'Step 06',
          title: 'Export MP4 / WebM with Studio Audio & Completion Chime',
          desc: 'Choose MP4 (default) or WebM at HD, Full HD, 2K, or 4K (24/30/60 FPS). Export renders silently with clean 48,000 Hz / 320 kbps audio and rings a completion bell chime as soon as your video is ready to download.',
          tip: 'You can edit smoothly at 480p Proxy and still export at crisp 2K or 4K!',
        },
      ],
      cpuTips: [
        {
          title: '100% On-Device Processing & Zero Heavy Copies',
          desc: 'Files stay referenced from your device storage and never leave your machine; caches clear automatically on New Project.',
        },
        {
          title: 'Separate Proxy Preview from Final Export',
          desc: 'Edit smoothly at 480p/720p in CPU Optimize while exporting at Full HD, 2K, or 4K.',
        },
        {
          title: 'Eco Thermal Mode on Android & iOS',
          desc: 'Reuses canvas memory buffers and caps preview FPS to keep battery and SoC temperature low.',
        },
        {
          title: 'Single-Slot 5-Minute Overwrite Auto-Backup',
          desc: 'Updates your current project or auto-backup slot in place every 5 minutes without cluttering your saved list.',
        },
      ],
      shortcutsList: [
        { key: 'Space', action: 'Play / Pause playback' },
        { key: 'S', action: 'Split selected clip at playhead' },
        { key: 'R', action: 'Reverse selected clip' },
        { key: 'Delete / Backspace', action: 'Delete selected clip' },
        { key: 'Ctrl + Z / Ctrl + Y', action: 'Undo / Redo edit' },
        { key: 'Left / Right Arrow', action: 'Step backward / forward 1 frame' },
      ],
    },
  },
};
