-- 3D 덕지 갤러리 1~5관 이름 저장용 신규 테이블 (기존 테이블 변경 없음)
CREATE TABLE IF NOT EXISTS gallery_halls (
  hall_no SMALLINT PRIMARY KEY CHECK (hall_no BETWEEN 1 AND 5),
  name VARCHAR(40) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO gallery_halls (hall_no, name) VALUES
  (1, '1관'),
  (2, '2관'),
  (3, '3관'),
  (4, '4관'),
  (5, '5관')
ON CONFLICT (hall_no) DO NOTHING;
