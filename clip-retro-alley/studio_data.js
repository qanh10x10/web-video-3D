window.STUDIO_PROJECT = {
  "meta": {
    "title": "Con Hem Sau Mua - Retro Low-Poly",
    "theme": "ps1",
    "aspect_ratio": "9:16",
    "width": 720,
    "height": 1280,
    "fps": 24,
    "duration": 16.125
  },
  "script": {
    "idea": "Con Hem Sau Mua - Retro Low-Poly",
    "narration_text": "Đêm xuống trên con hẻm nhỏ, ánh đèn máy bán nước tự động vẫn sáng rực. Ren và Yuki dừng chân bên góc phố quen thuộc sau cơn mưa. Toàn bộ khung cảnh retro low-poly này đang chạy hoàn toàn bằng Three.js và Clip Studio.",
    "voice": "vi-VN-NamMinhNeural",
    "rate": "+0%"
  },
  "audio": {
    "voice_file": "assets/dialogue.mp3",
    "lip_sync_fps": 30,
    "mouth_levels": []
  },
  "scenes": [
    {
      "id": "scene_1",
      "name": "1. Đêm xuống trên con",
      "headline": "1. Đêm xuống trên con",
      "accent_class": "accent-amber",
      "start": 0.0,
      "duration": 6.72,
      "place": "studio",
      "lighting": {
        "preset": "studio_day",
        "bg_color": "#161822",
        "floor_color": "#334155",
        "ambient": 0.75,
        "key_intensity": 1.35,
        "fog_enabled": false
      },
      "camera_preset": "push_in",
      "camera_keyframes": [
        {
          "t": 0.0,
          "pos": [
            0.0,
            1.8,
            4.6
          ],
          "target": [
            0.0,
            1.3,
            0.0
          ],
          "fov": 48
        },
        {
          "t": 6.72,
          "pos": [
            -0.3,
            1.68,
            3.8
          ],
          "target": [
            0.0,
            1.32,
            0.0
          ],
          "fov": 48
        }
      ],
      "characters": [
        {
          "id": "char_1",
          "name": "Host",
          "pos": [
            0.0,
            0.0,
            0.0
          ],
          "rot_y": 0.0,
          "scale": 1.0,
          "shirt_color": "#38bdf8",
          "hair_color": "#1e293b",
          "skin_color": "#fde0c8",
          "hat": "none",
          "expression": "happy",
          "pose": "wave",
          "has_glasses": false,
          "tongue_out": false,
          "seated": false
        }
      ],
      "props": [
        {
          "id": "prop_1",
          "kind": "signboard",
          "name": "Prop 1",
          "pos": [
            1.5,
            0.0,
            -1.4
          ],
          "rot_y": 0.0,
          "scale": 1.0,
          "color": "#14532d",
          "text": "CON HEM SAU MUA - "
        }
      ]
    },
    {
      "id": "scene_2",
      "name": "2. Ren và Yuki dừng",
      "headline": "2. Ren và Yuki dừng",
      "accent_class": "accent-cyan",
      "start": 6.72,
      "duration": 5.46,
      "place": "studio",
      "lighting": {
        "preset": "studio_day",
        "bg_color": "#1e293b",
        "floor_color": "#334155",
        "ambient": 0.75,
        "key_intensity": 1.35,
        "fog_enabled": false
      },
      "camera_preset": "orbit_left",
      "camera_keyframes": [
        {
          "t": 0.0,
          "pos": [
            0.0,
            1.8,
            4.6
          ],
          "target": [
            0.0,
            1.3,
            0.0
          ],
          "fov": 48
        },
        {
          "t": 5.46,
          "pos": [
            0.3,
            1.68,
            3.8
          ],
          "target": [
            0.0,
            1.32,
            0.0
          ],
          "fov": 48
        }
      ],
      "characters": [
        {
          "id": "char_1",
          "name": "Host",
          "pos": [
            0.0,
            0.0,
            0.0
          ],
          "rot_y": 0.0,
          "scale": 1.0,
          "shirt_color": "#38bdf8",
          "hair_color": "#1e293b",
          "skin_color": "#fde0c8",
          "hat": "none",
          "expression": "surprised",
          "pose": "talk",
          "has_glasses": true,
          "tongue_out": false,
          "seated": false
        }
      ],
      "props": [
        {
          "id": "prop_2",
          "kind": "crate",
          "name": "Prop 2",
          "pos": [
            -1.5,
            0.0,
            -1.4
          ],
          "rot_y": 0.0,
          "scale": 1.0,
          "color": "#d97706",
          "text": "CON HEM SAU MUA - "
        }
      ]
    },
    {
      "id": "scene_3",
      "name": "3. Toàn bộ khung cảnh",
      "headline": "3. Toàn bộ khung cảnh",
      "accent_class": "accent-coral",
      "start": 12.18,
      "duration": 6.72,
      "place": "studio",
      "lighting": {
        "preset": "studio_day",
        "bg_color": "#1e293b",
        "floor_color": "#334155",
        "ambient": 0.75,
        "key_intensity": 1.35,
        "fog_enabled": false
      },
      "camera_preset": "pull_back",
      "camera_keyframes": [
        {
          "t": 0.0,
          "pos": [
            0.0,
            1.8,
            4.6
          ],
          "target": [
            0.0,
            1.3,
            0.0
          ],
          "fov": 48
        },
        {
          "t": 6.72,
          "pos": [
            -0.3,
            1.68,
            3.8
          ],
          "target": [
            0.0,
            1.32,
            0.0
          ],
          "fov": 48
        }
      ],
      "characters": [
        {
          "id": "char_1",
          "name": "Host",
          "pos": [
            0.0,
            0.0,
            0.0
          ],
          "rot_y": 0.0,
          "scale": 1.0,
          "shirt_color": "#38bdf8",
          "hair_color": "#1e293b",
          "skin_color": "#fde0c8",
          "hat": "none",
          "expression": "neutral",
          "pose": "point",
          "has_glasses": false,
          "tongue_out": false,
          "seated": false
        }
      ],
      "props": [
        {
          "id": "prop_3",
          "kind": "desk",
          "name": "Prop 3",
          "pos": [
            1.5,
            0.0,
            -1.4
          ],
          "rot_y": 0.0,
          "scale": 1.0,
          "color": "#d97706",
          "text": "CON HEM SAU MUA - "
        }
      ]
    }
  ],
  "captions": [
    {
      "start": 0.25,
      "end": 4.402,
      "speaker": "Yuki",
      "text": "Wait... you pulled up to a rainy ramen alley at 2AM... in THAT shirt?"
    },
    {
      "start": 4.682,
      "end": 7.745,
      "speaker": "Ren",
      "text": "Main characters don't eat midnight ramen in a basic tee."
    },
    {
      "start": 8.025,
      "end": 11.835,
      "speaker": "Yuki",
      "text": "Bro, you're unemployed and acting like this is an anime ending."
    },
    {
      "start": 12.285,
      "end": 14.775,
      "speaker": "Ren",
      "text": "You met me at a very otaku time in my life."
    }
  ]
};
