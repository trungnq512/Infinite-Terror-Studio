# Thông tin chung

## Giới thiệu

Infinite Terror là ứng dụng host để chơi một câu chuyện nhập vai tương tác với runtime đang được tách biệt khỏi frontend.

## Mục tiêu

- Trưng bày narrative đã commit.
- Giữ state và save ở local repository.
- Tách host client preferences khỏi story memory.
- Khai thác BFF và Runtime Host như một black box.

## Quy tắc UI

- Không tự suy diễn stat, skill, ownership, hoặc roster từ prose.
- Không render raw prompt hoặc hidden logs.
- Không gắn navigation vào logo brand.
- Không chính thức thay đổi lore hoặc runtime rules ở frontend.
