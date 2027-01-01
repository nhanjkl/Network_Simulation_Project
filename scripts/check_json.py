# Kiểm tra một file JSON theo JSON Schema.
# Cài:  pip install jsonschema
# Dùng: python scripts/check_json.py <schema> <file>
# Mã thoát: 0 hợp lệ, 1 không hợp lệ, 2 không kiểm tra được (sai tham số, không đọc được file, schema hỏng).
import json
import sys

# Tránh lỗi in tiếng Việt trên console Windows.
sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")

try:
    from jsonschema import Draft202012Validator
    from jsonschema.exceptions import SchemaError
except ImportError:
    print("Missing library: jsonschema. Install by: pip install jsonschema", file=sys.stderr)
    sys.exit(2)


def reject_constant(name):
    # Python mặc định chấp nhận NaN/Infinity, nhưng đó không phải JSON chuẩn.
    raise ValueError(f"Value {name} is not a valid JSON")


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f, parse_constant=reject_constant)


def main(argv):
    if len(argv) != 3:
        print("Use: python scripts/check_json.py <schema> <file>", file=sys.stderr)
        return 2
    schema_path, data_path = argv[1], argv[2]

    try:
        schema = load(schema_path)
        Draft202012Validator.check_schema(schema)
    except (OSError, ValueError, SchemaError) as e:
        print(f"Cant use schema {schema_path}: {e}", file=sys.stderr)
        return 2

    try:
        data = load(data_path)
    except OSError as e:
        print(f"Cant read the file: {e}", file=sys.stderr)
        return 2
    except ValueError as e:
        print(f"ERROR {data_path}: JSON wrong syntax: {e}")
        return 1

    errors = sorted(Draft202012Validator(schema).iter_errors(data), key=lambda e: e.json_path)
    if not errors:
        print(f"OK {data_path}")
        return 0

    print(f"ERROR {data_path}: {len(errors)} ERROR")
    for e in errors:
        print(f"  {e.json_path}: {e.message}")
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
