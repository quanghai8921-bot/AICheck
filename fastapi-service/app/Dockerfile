version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    container_name: aicheck_postgres
    environment:
      POSTGRES_DB: aicheck_db
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  rabbitmq:
    image: rabbitmq:3-management-alpine
    container_name: aicheck_rabbitmq
    environment:
      RABBITMQ_DEFAULT_USER: guest
      RABBITMQ_DEFAULT_PASS: guest
    ports:
      - "5672:5672"    # Cổng gửi nhận message
      - "15672:15672"  # Giao diện trực quan Dashboard
    volumes:
      - rabbitmq_data:/var/lib/rabbitmq

  ollama:
    image: ollama/ollama:latest
    container_name: aicheck_ollama
    environment:
      - OLLAMA_NUM_PARALLEL=1        # Chỉ cấp 1 slot KV cache (tránh nhân đôi/nhân tư VRAM)
      - OLLAMA_MAX_LOADED_MODELS=1   # Chỉ giữ tối đa 1 model trong VRAM/RAM
      - OLLAMA_FLASH_ATTENTION=1     # Bật Flash Attention giảm VRAM KV cache & tăng tốc
      - OLLAMA_KV_CACHE_TYPE=q8_0    # Lượng tử hóa KV cache xuống 8-bit (~giảm 50% VRAM context)
      - OLLAMA_KEEP_ALIVE=5m         # Tự giải phóng VRAM/RAM sau 5 phút không có bài nộp
    ports:
      - "11434:11434"
    volumes:
      - ollama_data:/root/.ollama
    deploy:
      resources:
        limits:
          memory: 6G
        reservations:
          devices:
            - driver: nvidia
              count: 1
              capabilities: [gpu]

volumes:
  pgdata:
  rabbitmq_data:
  ollama_data:
