# API と MCP で返すエラー。次に何をすればよいかを message と details に入れる
class Api::Error < StandardError
  attr_reader :status, :code, :details

  def initialize(status, code, message, details = {})
    super(message)
    @status = status
    @code = code
    @details = details
  end

  def as_json(*)
    { error: code, message: message, **details }
  end

  def self.not_found(what)
    new(:not_found, 'not_found', "#{what} was not found, or this token cannot see it.")
  end

  def self.unknown_value(field, value, choices)
    new(:unprocessable_content, 'unknown_value', "Unknown #{field}: #{value}.", field: field, choices: choices)
  end
end
